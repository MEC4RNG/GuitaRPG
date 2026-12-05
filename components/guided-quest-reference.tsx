"use client";

import { getGuidedQuestExamples, type GuidedQuestExample } from "@/lib/learning-paths/examples";
import { InteractiveMusicalPlayer } from "./interactive-musical-player";
import { GuidedExampleSave } from "./guided-example-save";
import styles from "./guided-quest-reference.module.css";

type Placement = "map" | "panel";

type ExampleSelection = {
  selectedRecordingId?: string;
  onSelectRecording: (id: string) => void;
};

function firstColumnInstruction(tab: GuidedQuestExample["tab"]) {
  const notes = tab.events[0].notes.map((note) => {
    const string = tab.tuning.strings_low_to_high.find(
      (item) => item.string_number === note.string_number,
    )!;
    if (note.state === "OPEN") return `the open ${string.open_pitch} string`;
    if (note.state === "MUTED") return `a muted ${string.open_pitch} string`;
    return `fret ${note.fret} on ${string.open_pitch}`;
  });
  return new Intl.ListFormat("en", { type: "conjunction" }).format(notes);
}

export function GuidedQuestReference({
  pathSlug,
  version,
  stepSlug,
  placement,
  selectedRecordingId,
  onSelectRecording,
}: ExampleSelection & {
  pathSlug: string;
  version: number;
  stepSlug: string;
  placement: Placement;
}) {
  const examples = getGuidedQuestExamples(pathSlug, version, stepSlug);
  const example = examples.find((item) => item.recording.id === selectedRecordingId) ?? examples[0];
  if (!example) return null;

  const onMap = placement === "map";
  const Heading = onMap ? "h2" : "h3";
  return (
    <section
      className={styles.reference}
      data-placement={placement}
      id={onMap ? "guided-quest-tab" : undefined}
      tabIndex={onMap ? -1 : undefined}
      aria-label="Listening and tablature"
    >
      <Heading className={styles.heading}>{onMap ? "Guitar tab" : "Listen and play"}</Heading>
      <strong>{example.title}</strong>
      <p className={styles.playingTip}>{example.playingTip}</p>
      <InteractiveMusicalPlayer
        key={example.recording.id}
        example={example}
        choices={
          examples.length > 1 && (
            <div role="group" aria-label="Choose a musical example" className={styles.choices}>
              {examples.map((item, index) => (
                <button
                  key={item.recording.id}
                  type="button"
                  aria-pressed={item.recording.id === example.recording.id}
                  onClick={() => onSelectRecording(item.recording.id)}
                >
                  {index === 0 ? "Objective example" : item.title}
                </button>
              ))}
            </div>
          )
        }
        readingGuide={
          <details className={styles.guide} open={onMap && stepSlug === "build-two-triads"}>
            <summary>How to read this tab</summary>
            <p>
              Read the numbered columns from left to right. The top line is your thinnest string.
              The bottom line is your thickest.
            </p>
            <p>
              A number on a string tells you which fret to play. For 0, pluck the open string. Play
              numbers stacked in one column together and skip the strings left blank. Listen for the
              rhythm.
            </p>
            <p>In the first column of this example, play {firstColumnInstruction(example.tab)}.</p>
          </details>
        }
      />
      {onMap && <GuidedExampleSave example={example} />}
    </section>
  );
}
