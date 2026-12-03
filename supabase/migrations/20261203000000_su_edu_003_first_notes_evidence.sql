-- SU-EDU-003 First Notes v1 Skill evidence eligibility.
-- Replaces the existing projector with a narrower eligibility check for this path.
-- Preserves the established PROF_V1 / CONF_V1 calculations and historical rows.
begin;

create or replace function private.apply_result_skill_progression_v1(p_result_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  r public.quest_results; q public.quests; ref record; state public.player_skill_states;
  domain_slug text; dimension text; dimension_score numeric; overall_score numeric; demand numeric;
  exposure boolean; has_musical_evidence boolean; informative boolean; evidence_conf text; challenge text; raw_delta numeric;
  repetition numeric; prior_easy integer; weighted numeric; after_score numeric; after_conf numeric;
  after_assessment text; after_level text; positive_count integer; negative_count integer;
  contradiction boolean; informative_count integer; session_count integer; current_low numeric; current_high numeric;
begin
  select * into r from public.quest_results where id=p_result_id;
  if not found then raise exception using errcode='23503',message='Result does not exist'; end if;
  select * into q from public.quests where id=r.quest_id;
  insert into private.skill_progression_baselines(player_id,skill_id,assessment_status,visible_level,
    proficiency_score,confidence_score,readiness_status,readiness_score,readiness_model_version,
    exposure_count,evidence_count,last_practiced_at,last_evidence_at)
  select player_id,skill_id,assessment_status,visible_level,proficiency_score,confidence_score,
    readiness_status,readiness_score,readiness_model_version,exposure_count,evidence_count,last_practiced_at,last_evidence_at
  from public.player_skill_states where player_id=r.player_id
  on conflict(player_id,skill_id) do nothing;
  select slug into domain_slug from public.taxonomy_entities where id=q.primary_domain_id;
  dimension:=case domain_slug when 'technique' then 'TECHNIQUE' when 'fretboard' then 'FRETBOARD'
    when 'harmony_theory' then 'THEORY' when 'rhythm' then 'RHYTHM'
    when 'creativity_expression' then 'CREATIVE' when 'ear_musicianship' then 'THEORY' else 'CONSTRAINT' end;
  overall_score:=coalesce((q.difficulty_profile#>>'{overall,score}')::numeric,
    case q.declared_overall_demand when 'I' then 10 when 'II' then 30 when 'III' then 50 when 'IV' then 70 else 90 end);
  dimension_score:=case when coalesce((q.difficulty_profile#>>array['dimensions',dimension,'applicable'])::boolean,false)
    then (q.difficulty_profile#>>array['dimensions',dimension,'score'])::numeric else null end;
  demand:=round((coalesce(dimension_score,overall_score)*.65+overall_score*.35)::numeric,2);
  evidence_conf:=case when r.confidence_summary='MIXED' then 'MODERATE' else r.confidence_summary end;
  exposure:=r.meaningful_attempt and r.outcome<>'ABANDONED';
  -- First Notes uses explicit SELF criteria. Active time or unknown observations
  -- can record exposure without supplying information about performance.
  has_musical_evidence := not coalesce(
    q.metadata @> '{"learning_path_slug":"first-notes","learning_path_version":1}'::jsonb, false
  ) or exists (
    select 1 from public.quest_result_evidence e
    where e.result_id=r.id and e.result_criterion_id is not null
      and e.verification_mode='SELF' and e.source_authority='PLAYER'
      and e.criterion_state in ('MET','NOT_MET')
  );

  for ref in
    select q.primary_skill_id as skill_id,'PRIMARY_SKILL'::text as role
    union all select skill_id,role from public.quest_skill_roles where quest_id=q.id
  loop
    informative:=exposure and ref.role='PRIMARY_SKILL' and has_musical_evidence;
    insert into public.player_skill_states(player_id,skill_id) values(r.player_id,ref.skill_id)
      on conflict(player_id,skill_id) do nothing;
    select * into state from public.player_skill_states where player_id=r.player_id and skill_id=ref.skill_id for update;
    if exists(select 1 from public.skill_progression_events where source_result_id=r.id and skill_id=ref.skill_id) then continue; end if;
    challenge:=private.prof_v1_challenge(demand,state.proficiency_score);
    select count(*) into prior_easy from public.skill_progression_events e
      where e.player_id=r.player_id and e.skill_id=ref.skill_id and e.source_quest_id=q.id
        and e.outcome='CLEARED' and e.challenge_band in ('VERY_COMFORTABLE','COMFORTABLE') and e.informative_evidence;
    repetition:=case when informative and r.outcome='CLEARED' and challenge in ('VERY_COMFORTABLE','COMFORTABLE')
      then greatest(.25,1-prior_easy*.25) else 1 end;
    raw_delta:=case when informative then private.prof_v1_raw_delta(challenge,r.outcome) else 0 end;
    after_score:=state.proficiency_score;
    after_conf:=state.confidence_score;
    after_assessment:=state.assessment_status;
    contradiction:=false;
    if informative then
      if state.proficiency_score is null then
        after_score:=least(79,greatest(0,demand+(case r.outcome when 'CLEARED' then 0 when 'PARTIAL' then -6 else -12 end)*
          case evidence_conf when 'LOW' then .5 when 'MODERATE' then .75 else 1 end));
      else
        weighted:=greatest(-8,least(8,raw_delta*case evidence_conf when 'LOW' then .5 when 'MODERATE' then .75 else 1 end*repetition));
        after_score:=greatest(0,least(100,state.proficiency_score+weighted));
        if state.assessment_status='ESTABLISHED' then
          select count(*) filter(where applied_score_delta>0),count(*) filter(where applied_score_delta<0)
            into positive_count,negative_count from (
              select applied_score_delta from public.skill_progression_events where player_id=r.player_id and skill_id=ref.skill_id and informative_evidence order by occurred_at desc,id desc limit 2
            ) recent;
          current_low:=floor(state.proficiency_score/20)*20; current_high:=least(100,current_low+19.99);
          if private.prof_v1_level(after_score)>state.visible_level and positive_count<1 then after_score:=current_high; end if;
          if private.prof_v1_level(after_score)<state.visible_level and negative_count<1 then after_score:=current_low; end if;
        end if;
      end if;
      after_score:=round(after_score,2);
      after_conf:=least(100,state.confidence_score+case evidence_conf when 'LOW' then 10 when 'MODERATE' then 20 else 25 end*repetition);
      select count(*),count(distinct source_session_id),
        coalesce(bool_or(applied_score_delta>0),false) and coalesce(bool_or(applied_score_delta<0),false)
        into informative_count,session_count,contradiction
      from (select * from public.skill_progression_events where player_id=r.player_id and skill_id=ref.skill_id and informative_evidence order by occurred_at desc,id desc limit 4) recent;
      contradiction:=contradiction or ((after_score-coalesce(state.proficiency_score,after_score))>0 and exists(
        select 1 from public.skill_progression_events where player_id=r.player_id and skill_id=ref.skill_id and informative_evidence and applied_score_delta<0 order by occurred_at desc limit 4));
      if state.assessment_status='ESTABLISHED' or (informative_count+1>=3 and session_count+1>=2 and after_conf>=60 and not contradiction)
        then after_assessment:='ESTABLISHED'; else after_assessment:='ESTIMATED'; end if;
    end if;
    after_level:=case when after_score is null then null else private.prof_v1_level(after_score) end;

    insert into public.skill_progression_events(player_id,skill_id,source_result_id,source_session_id,source_quest_id,
      skill_role,proficiency_model_version,confidence_model_version,meaningful_exposure,meaningful_attempt,informative_evidence,outcome,
      evidence_confidence,demand_dimension,demand_score,challenge_band,repetition_factor,score_before,raw_score_delta,
      applied_score_delta,score_after,visible_level_before,visible_level_after,confidence_before,confidence_delta,confidence_after,
      assessment_before,assessment_after,contradiction_gate,context_signature,reason_code,occurred_at)
    values(r.player_id,ref.skill_id,r.id,r.session_id,q.id,ref.role,'PROF_V1','CONF_V1',exposure,r.meaningful_attempt,informative,r.outcome,
      evidence_conf,dimension,demand,challenge,repetition,state.proficiency_score,raw_delta,
      coalesce(after_score-state.proficiency_score,0),after_score,state.visible_level,after_level,state.confidence_score,
      after_conf-state.confidence_score,after_conf,state.assessment_status,after_assessment,contradiction,
      q.slug,case when not exposure then 'NONMEANINGFUL_NO_EVIDENCE' when ref.role<>'PRIMARY_SKILL' then 'SUPPORTING_EXPOSURE_ONLY'
        when not informative then 'NO_MUSICAL_OBSERVATION'
        when state.proficiency_score is null then 'INITIAL_PRIMARY_ESTIMATE' else 'PRIMARY_EVIDENCE_APPLIED' end,r.finalized_at);

    update public.player_skill_states set assessment_status=after_assessment,visible_level=after_level,
      proficiency_score=after_score,confidence_score=after_conf,
      exposure_count=exposure_count+case when exposure then 1 else 0 end,
      evidence_count=evidence_count+case when informative then 1 else 0 end,
      last_practiced_at=case when exposure then greatest(coalesce(last_practiced_at,'-infinity'),r.finalized_at) else last_practiced_at end,
      last_evidence_at=case when informative then greatest(coalesce(last_evidence_at,'-infinity'),r.finalized_at) else last_evidence_at end,
      proficiency_model_version='PROF_V1',confidence_model_version='CONF_V1',updated_at=clock_timestamp()
      where player_id=r.player_id and skill_id=ref.skill_id;
  end loop;
end $$;

commit;
