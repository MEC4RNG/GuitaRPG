"use client";

import { useEffect, useRef, useState } from "react";
import { getCodexEntry, type CodexRouteKind } from "@/lib/codex/catalog-v1";
import {
  referenceScaleDegrees,
  referenceTriadVoicings,
  referenceSubdivisions,
} from "@/lib/codex/v2/compact-references";
import type { ReferenceActivity } from "@/lib/workbook/reference-activity";
import { CodexActivitySave } from "@/components/codex-activity-save";
import type { CodexV2ReferenceBlock } from "@/lib/codex/v2/content";
import { CodexV2Fretboard } from "./codex-v2-fretboard";
import { CodexV2ChordVoicings } from "./codex-v2-chord-voicings";
import { CodexV2ArpeggioSequencer } from "./codex-v2-arpeggio-sequencer";
import { CodexReferenceLink } from "./quest-codex-reference";

function RelatedReference({
  kind,
  slug,
  label,
}: {
  kind: CodexRouteKind;
  slug: string;
  label: string;
}) {
  const entry = getCodexEntry(kind, slug);
  if (!entry) return label;
  return (
    <CodexReferenceLink
      reference={{
        kind: entry.kind,
        slug: entry.slug,
        name: entry.name,
        href: entry.href,
        role: "learning_support",
      }}
    >
      {label}
    </CodexReferenceLink>
  );
}

type AudioContextRef = { current: AudioContext | null };

function playReferenceTone(ref: AudioContextRef, midi: number) {
  try {
    const context = ref.current ?? new AudioContext();
    ref.current = context;
    void context.resume();
    const start = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.13, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.5);
  } catch {
    // A visual reference remains usable when audio is blocked or unavailable.
  }
}

export function ScaleDegreesReference({
  initialActivity,
}: {
  initialActivity?: ReferenceActivity;
}) {
  const [selected, setSelected] = useState(
    initialActivity?.kind === "scale_degrees"
      ? initialActivity.state.degree
      : referenceScaleDegrees[0].degree,
  );
  const audioRef = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      if (audioRef.current) void audioRef.current.close();
    },
    [],
  );
  const active = referenceScaleDegrees[selected - 1];
  return (
    <div className="cv2-interactive">
      <span className="cv2-eyebrow">Interactive music reference</span>
      <h3>C major · scale degrees 1–7</h3>
      <p>Select a note to hear its pitch and see its relationship to the tonic.</p>
      <div className="cv2-degree-list" role="group" aria-label="C major scale degrees">
        {referenceScaleDegrees.map((note) => (
          <button
            key={note.pitch}
            type="button"
            aria-pressed={note.degree === selected}
            onClick={() => {
              setSelected(note.degree);
              playReferenceTone(audioRef, note.midi);
            }}
          >
            <strong>{note.pitch}</strong>
            <span>{note.degree}</span>
          </button>
        ))}
      </div>
      <div className="cv2-reference-detail" role="status">
        <strong>
          Degree {active.degree} · {active.pitch}
        </strong>
        <span>{active.role}</span>
        <p>
          In C major, C is the home note (degree 1). The other degree numbers describe how the notes
          relate to that tonal center, not which finger to use.
        </p>
      </div>
      <CodexActivitySave activity={{ kind: "scale_degrees", state: { degree: selected } }} />
      <p className="cv2-related-reference">
        What am I looking at? Start with the{" "}
        <RelatedReference kind="concepts" slug="major_scale" label="Major Scale" /> or{" "}
        <RelatedReference kind="contexts" slug="tonal_center" label="Tonal Center" />.
      </p>
    </div>
  );
}

export function TriadFretboardReference({
  includeFullTriad = false,
  initialActivity,
}: {
  includeFullTriad?: boolean;
  initialActivity?: ReferenceActivity;
}) {
  const [openedExplorer, setOpenedExplorer] = useState(false);
  const [selection, setSelection] = useState(
    initialActivity?.kind === "triad_reference"
      ? initialActivity.state.voicing
      : referenceTriadVoicings[0].id,
  );
  const voicing =
    referenceTriadVoicings.find((candidate) => candidate.id === selection) ??
    referenceTriadVoicings[0];
  const strings = [
    { no: 3, tuning: "G3", x: 78 },
    { no: 2, tuning: "B3", x: 191 },
    { no: 1, tuning: "E4", x: 304 },
  ];
  const firstY = 48;
  const fretHeight = 46;
  return (
    <div className="cv2-interactive">
      <span className="cv2-eyebrow">Interactive guitar reference</span>
      <h3>Triad voicings · standard tuning</h3>
      <p>
        Compare the same three strings (G, B and high E). Each dot gives the note at that string and
        fret, not a suggested fingering.
      </p>
      <div className="cv2-voicing-select" role="group" aria-label="Choose a triad voicing">
        {referenceTriadVoicings.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === selection}
            onClick={() => setSelection(item.id)}
          >
            {item.label}
            {item.id === "f-first" ? " · inversion" : ""}
          </button>
        ))}
      </div>
      <svg
        className="cv2-fret-svg"
        viewBox="0 0 385 350"
        role="img"
        aria-label={`${voicing.label} ${voicing.inversion}: string 3 fret ${voicing.frets[0]} ${voicing.notes[0]}, string 2 fret ${voicing.frets[1]} ${voicing.notes[1]}, string 1 fret ${voicing.frets[2]} ${voicing.notes[2]}`}
      >
        <title>{`${voicing.label} on strings G, B, high E in standard tuning`}</title>
        {Array.from({ length: 6 }, (_, fret) => (
          <g key={fret}>
            <line
              x1="60"
              x2="325"
              y1={firstY + fret * fretHeight}
              y2={firstY + fret * fretHeight}
              stroke="currentColor"
              strokeOpacity={fret === 0 ? 0.65 : 0.25}
              strokeWidth={fret === 0 ? 5 : 2}
            />
            {fret < 5 ? (
              <text
                x="33"
                y={firstY + fret * fretHeight + fretHeight / 2 + 5}
                textAnchor="middle"
                fill="currentColor"
                opacity="0.65"
                fontSize="13"
              >
                {fret + 1}
              </text>
            ) : null}
          </g>
        ))}
        {strings.map((string, index) => (
          <g key={string.no}>
            <line
              x1={string.x}
              x2={string.x}
              y1={firstY}
              y2={firstY + 5 * fretHeight}
              stroke="currentColor"
              strokeOpacity="0.42"
              strokeWidth="2"
            />
            <text x={string.x} y="26" textAnchor="middle" fill="currentColor" fontSize="14">
              {string.tuning}
            </text>
            <text x={string.x} y="305" textAnchor="middle" fill="currentColor" fontSize="13">
              String {string.no}
            </text>
            <circle
              cx={string.x}
              cy={firstY + (voicing.frets[index] - 0.5) * fretHeight}
              r="19"
              fill="#d3a956"
              stroke="#2d2415"
              strokeWidth="2"
            />
            <text
              x={string.x}
              y={firstY + (voicing.frets[index] - 0.5) * fretHeight + 5}
              textAnchor="middle"
              fill="#222017"
              fontSize="13"
              fontWeight="700"
            >
              {voicing.notes[index].replace(/[0-9]/g, "")}
            </text>
          </g>
        ))}
      </svg>
      <div className="cv2-reference-detail" role="status">
        <strong>
          {voicing.label} · {voicing.inversion}
        </strong>
        <span>{voicing.notes.join(" · ")} (low to high)</span>
        <p>{voicing.explanation}</p>
      </div>
      <CodexActivitySave activity={{ kind: "triad_reference", state: { voicing: selection } }} />
      <p className="cv2-related-reference">
        Why does order matter? Read about{" "}
        <RelatedReference kind="concepts" slug="chord_inversion" label="Chord Inversions" /> and{" "}
        <RelatedReference kind="concepts" slug="chord_voicing" label="Chord Voicings" />.
      </p>
      {includeFullTriad ? (
        <details
          className="cv2-triad-expanded"
          onToggle={(event) => {
            if (event.currentTarget.open) setOpenedExplorer(true);
          }}
        >
          <summary>Explore more triad voicings</summary>
          {openedExplorer ? <CodexV2ChordVoicings mode="inversions" /> : null}
        </details>
      ) : null}
    </div>
  );
}

type Playback = {
  context: AudioContext;
  interval: number;
  firstTime: number;
  nextTime: number;
  index: number;
  division: number;
  secondsPerStep: number;
};
function scheduleClick(context: AudioContext, at: number, accented: boolean) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = accented ? 980 : 660;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(accented ? 0.28 : 0.12, at + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.065);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.07);
}
export function RhythmGridReference({ initialActivity }: { initialActivity?: ReferenceActivity }) {
  const initial = initialActivity?.kind === "rhythm_grid" ? initialActivity.state : undefined;
  const [bpm, setBpm] = useState(initial?.bpm ?? 80);
  const [divisionId, setDivisionId] = useState(initial?.subdivision ?? "eighth");
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const playbackRef = useRef<Playback | null>(null);
  const choice =
    referenceSubdivisions.find((item) => item.id === divisionId) ?? referenceSubdivisions[1];

  function stop() {
    const playback = playbackRef.current;
    playbackRef.current = null;
    if (playback) {
      window.clearInterval(playback.interval);
      void playback.context.close();
    }
    setPlaying(false);
    setStep(-1);
  }
  useEffect(
    () => () => {
      const playback = playbackRef.current;
      playbackRef.current = null;
      if (playback) {
        window.clearInterval(playback.interval);
        void playback.context.close();
      }
    },
    [],
  );

  function start() {
    if (playbackRef.current) return stop();
    try {
      const context = new AudioContext();
      void context.resume();
      const firstTime = context.currentTime + 0.085;
      const secondsPerStep = 60 / bpm / choice.count;
      const state: Playback = {
        context,
        firstTime,
        nextTime: firstTime,
        index: 0,
        division: choice.count,
        secondsPerStep,
        interval: 0,
      };
      const scheduler = () => {
        if (playbackRef.current !== state) return;
        while (state.nextTime < context.currentTime + 0.15) {
          try {
            scheduleClick(context, state.nextTime, state.index % (4 * state.division) === 0);
          } catch {
            stop();
            return;
          }
          state.nextTime += state.secondsPerStep;
          state.index++;
        }
        const elapsed = context.currentTime - state.firstTime;
        const active =
          elapsed < 0 ? -1 : Math.floor(elapsed / state.secondsPerStep) % (4 * state.division);
        setStep((previous) => (previous === active ? previous : active));
      };
      playbackRef.current = state;
      state.interval = window.setInterval(scheduler, 25);
      setPlaying(true);
      scheduler();
    } catch {
      stop();
    }
  }

  return (
    <div className="cv2-interactive">
      <span className="cv2-eyebrow">Interactive rhythm reference</span>
      <h3>4/4 subdivision grid · quarter-note pulse</h3>
      <p>
        Change note density without changing the underlying tempo. The first click of each bar is
        accented; the other subdivisions are softer.
      </p>
      <div className="cv2-tempo-control">
        <label htmlFor="cv2-bpm">
          Tempo: <strong>{bpm} BPM</strong>
        </label>
        <input
          id="cv2-bpm"
          aria-label="Tempo in beats per minute"
          type="range"
          min="40"
          max="180"
          step="1"
          value={bpm}
          onChange={(event) => {
            stop();
            setBpm(Number(event.target.value));
          }}
        />
      </div>
      <div className="cv2-voicing-select" role="group" aria-label="Subdivision">
        {referenceSubdivisions.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={divisionId === item.id}
            onClick={() => {
              stop();
              setDivisionId(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        className="cv2-beat-grid"
        aria-label={`${choice.label} subdivisions, four quarter-note beats`}
      >
        {Array.from({ length: 4 }, (_, beat) => (
          <div className="cv2-beat" key={beat}>
            <strong>Beat {beat + 1}</strong>
            <div
              className="cv2-beat-parts"
              style={{ gridTemplateColumns: `repeat(${choice.count}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: choice.count }, (_, part) => {
                const index = beat * choice.count + part;
                return (
                  <span
                    key={index}
                    className={step === index ? "is-active" : ""}
                    aria-label={`Beat ${beat + 1}, part ${part + 1}`}
                  >
                    {part === 0 ? beat + 1 : choice.spoken[part]}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="cv2-playback-controls">
        <button type="button" onClick={start} aria-pressed={playing}>
          {playing ? "■ Stop metronome" : "▶ Play metronome"}
        </button>
        <span role="status">
          {playing
            ? `${bpm} BPM · ${choice.label} notes`
            : "Stopped · audio starts only when you press Play"}
        </span>
      </div>
      <CodexActivitySave
        activity={{ kind: "rhythm_grid", state: { bpm, subdivision: divisionId } }}
      />
      <p className="cv2-related-reference">
        What am I counting? Read{" "}
        <RelatedReference
          kind="concepts"
          slug="eighth_note_subdivision"
          label="Eighth-Note Subdivision"
        />{" "}
        or <RelatedReference kind="concepts" slug="triplet_feel" label="Triplet Feel" />.
      </p>
    </div>
  );
}

export function CodexV2Reference({
  blocks,
  includeFullTriad = true,
}: {
  blocks: readonly CodexV2ReferenceBlock[];
  includeFullTriad?: boolean;
}) {
  if (!blocks.length) return null;
  return (
    <aside className="cv2-reference-stack" aria-label="Interactive musical examples">
      {blocks.map((block) => (
        <div key={block.id}>
          {block.kind === "SCALE_DEGREES" ? <ScaleDegreesReference /> : null}
          {block.kind === "TRIAD_FRETBOARD" ? (
            <TriadFretboardReference includeFullTriad={includeFullTriad} />
          ) : null}
          {block.kind === "RHYTHM_GRID" ? <RhythmGridReference /> : null}
          {block.kind === "FRETBOARD_NOTE_LOCATION" ? (
            <CodexV2Fretboard mode="note_location" />
          ) : null}
          {block.kind === "FRETBOARD_SCALE_MAP" ? <CodexV2Fretboard mode="scale_mapping" /> : null}
          {block.kind === "FRETBOARD_INTERVALS" ? (
            <CodexV2Fretboard mode="interval_recognition" />
          ) : null}
          {block.kind === "CHORD_INVERSION_EXPLORER" ? (
            <CodexV2ChordVoicings mode="inversions" />
          ) : null}
          {block.kind === "VOICE_LEADING_EXPLORER" ? (
            <CodexV2ChordVoicings mode="voice_leading" />
          ) : null}
          {block.kind === "ARPEGGIO_SEQUENCER" ? <CodexV2ArpeggioSequencer /> : null}
        </div>
      ))}
    </aside>
  );
}
