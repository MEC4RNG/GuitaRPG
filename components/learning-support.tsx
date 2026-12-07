import { useId } from "react";

import { learningPathHref } from "@/lib/learning-paths/href";
import {
  getLearningSupport,
  type LearningSkillEvidence,
  type LearningSupportInput,
  type LearningSupportLevel,
} from "@/lib/learning-paths/support";
import type { QuestCodexReference } from "@/lib/quest/codex-references";
import Link from "next/link";

import { GET_READY_HREF } from "@/lib/learning-paths/get-ready";
import { ContextualResourceButton } from "./contextual-resource-button";
import { LearningPreparationContent } from "./learning-preparation";
import styles from "./learning-support.module.css";
import { CodexReferenceLink } from "./quest-codex-reference";

const sectionOrder = {
  beginner: ["preparation", "required", "foundations", "recommended", "related"],
  foundational: ["preparation", "required", "recommended", "foundations", "related"],
  intermediate: ["required", "recommended", "foundations", "preparation", "related"],
  advanced: ["required", "recommended", "foundations", "related", "preparation"],
} as const satisfies Record<LearningSupportLevel, readonly string[]>;

const evidenceLabel = {
  ESTABLISHED: "Established proficiency",
  ESTIMATED: "Estimated proficiency",
  UNRATED: "Proficiency evidence pending",
} as const;

function ResourceList({
  title,
  references,
  evidence,
}: {
  title: string;
  references: readonly QuestCodexReference[];
  evidence?: LearningSkillEvidence;
}) {
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      <ul>
        {references.map((reference) => {
          const assessment = reference.kind === "SKILL" ? evidence?.[reference.slug] : undefined;
          return (
            <li key={`${reference.kind}:${reference.slug}`}>
              <CodexReferenceLink reference={{ ...reference, role: "learning_support" }} />
              {assessment && <small>{evidenceLabel[assessment]}</small>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function LearningSupportContent({
  evidence,
  preparationAnchor,
  contextualPreparation = false,
  ...input
}: LearningSupportInput & {
  evidence?: LearningSkillEvidence;
  preparationAnchor?: string;
  contextualPreparation?: boolean;
}) {
  const { level, preparation, requiredObjectives, recommended, foundations, related } =
    getLearningSupport(input);
  const preparationTitle = useId();
  const path = input.path;
  const sections = {
    preparation: preparation && (
      <section className={styles.section} aria-labelledby={preparationTitle} id={preparationAnchor}>
        <h3 id={preparationTitle}>
          {contextualPreparation ? (
            <ContextualResourceButton
              resource={{
                id: `learning-preparation:${path?.slug ?? "general"}`,
                title: "Before You Begin",
                category: "Learning support",
                presentation: "expanded",
                fullHref: GET_READY_HREF,
                body: <LearningPreparationContent preparation={preparation} />,
              }}
            >
              Before You Begin
            </ContextualResourceButton>
          ) : (
            "Before You Begin"
          )}
        </h3>
        {contextualPreparation ? (
          <p>{preparation.introduction}</p>
        ) : (
          <LearningPreparationContent preparation={preparation} />
        )}
      </section>
    ),
    required: path && requiredObjectives.length > 0 && (
      <section className={styles.section}>
        <h3>Required Objectives</h3>
        <ul>
          {requiredObjectives.map((objective) => (
            <li key={objective.slug}>
              <Link className="text-link" href={learningPathHref(path.slug, objective.slug)}>
                {objective.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ),
    recommended: recommended.length > 0 && (
      <ResourceList
        title="Recommended prerequisite Skills"
        references={recommended}
        evidence={evidence}
      />
    ),
    foundations: foundations.length > 0 && (
      <ResourceList title="Recommended foundations" references={foundations} evidence={evidence} />
    ),
    related: related.length > 0 && (
      <ResourceList title="Related Codex entries" references={related} evidence={evidence} />
    ),
  };
  return (
    <div className={styles.content}>
      {sectionOrder[level].map((key) =>
        sections[key] ? <div key={key}>{sections[key]}</div> : null,
      )}
    </div>
  );
}
