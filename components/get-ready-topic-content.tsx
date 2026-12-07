import Link from "next/link";

import { getFirstNotesLessonExample } from "@/lib/learning-paths/examples";
import {
  getReadyInstructions,
  type GetReadyInstruction,
  type GetReadyTopic,
} from "@/lib/learning-paths/get-ready";
import { tuningSnapshot } from "@/lib/workbook/document-v1";

import { InstructionalFigure } from "./instructional-figure";
import { InteractiveMusicalPlayer } from "./interactive-musical-player";

const standardTuning = tuningSnapshot("standard");

function Instructions({ topic }: { topic: keyof typeof getReadyInstructions }) {
  return getReadyInstructions[topic].map((instruction: GetReadyInstruction) => (
    <div key={instruction.title} className="get-ready-instruction" id={instruction.id}>
      <div className="get-ready-instruction-copy">
        <h3>{instruction.title}</h3>
        <p>{instruction.summary}</p>
        {instruction.steps?.length ? (
          <ol>
            {instruction.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : null}
      </div>
      {instruction.illustrations?.length ? (
        <div className="get-ready-figures">
          {instruction.illustrations.map((image) => (
            <InstructionalFigure key={image.src} image={image} />
          ))}
        </div>
      ) : null}
    </div>
  ));
}

export function GetReadyTopicContent({ topic }: { topic: GetReadyTopic }) {
  switch (topic) {
    case "get-to-know-your-guitar":
      return (
        <>
          <p>
            The body rests against you. The neck holds the fingerboard, and the headstock holds the
            tuning pegs. The strings run from the bridge on the body to the pegs.
          </p>
          <dl className="get-ready-terms">
            <div>
              <dt>Strings</dt>
              <dd>
                Count from the thinnest string. High E is string 1 and low E is string 6. High and
                low describe pitch.
              </dd>
            </div>
            <div>
              <dt>Nut and frets</dt>
              <dd>
                The nut guides the strings where the fingerboard meets the headstock. Count fret
                positions from the nut toward the body. Each metal fret is one semitone higher than
                the previous position.
              </dd>
            </div>
            <div>
              <dt>Open string</dt>
              <dd>Pluck without pressing the string down to hear its open note.</dd>
            </div>
          </dl>
          <Link className="text-link" href="/codex/skills/note_location">
            Note Location in the Codex
          </Link>
        </>
      );
    case "get-comfortable":
      return (
        <>
          <Instructions topic="get-comfortable" />
        </>
      );
    case "tune-your-guitar":
      return (
        <>
          <p>Standard tuning from the thickest string to the thinnest</p>
          <ul
            className="get-ready-tuning"
            role="list"
            aria-label="Standard tuning from low to high"
          >
            {standardTuning.strings_low_to_high.map(({ string_number, open_pitch }) => (
              <li key={string_number}>
                <span>String {string_number}</span>
                <strong>{open_pitch}</strong>
              </li>
            ))}
          </ul>
          <ol>
            <li>
              Switch on a clip-on tuner or use a tuning app in guitar or chromatic mode. Pluck one
              open string and let the tuner settle.
            </li>
            <li>
              Identify that string’s tuning peg before turning it. If the string is flat, turn in
              small increments to raise the pitch. If it is sharp, loosen a little and bring it back
              up to the target.
            </li>
            <li>
              Repeat for all six strings and check them again. If the pitch seems far off or the
              string feels very tight, pause and check the string, peg, and target before tightening
              further.
            </li>
          </ol>
          <Link className="text-link" href="/codex/contexts/standard_tuning">
            Standard Tuning in the Codex
          </Link>
        </>
      );
    case "prepare-your-hands":
      return (
        <>
          <Instructions topic="prepare-your-hands" />
          <Link className="text-link" href="/codex/skills/finger_placement">
            Finger Placement in the Codex
          </Link>
        </>
      );
    case "read-guitar-tablature":
      return (
        <>
          <ol>
            <li>
              The six lines represent the six strings. The highest-pitched string, high E, appears
              on top. The lowest-pitched string, low E, appears at the bottom.
            </li>
            <li>
              Each number tells you which fret to play on its line. A 0 means play the open string.
            </li>
            <li>
              Read from left to right. Blank lines stay silent. Numbers stacked in the same column
              are played together.
            </li>
          </ol>
          <div className="get-ready-tab">
            <h3>Try the opening of Frère Jacques</h3>
            <p>
              Play 0, 2, 4, 0 on the high E string. Repeat the four notes to match the recording.
            </p>
            <InteractiveMusicalPlayer example={getFirstNotesLessonExample("melody")} />
          </div>
        </>
      );
    case "use-a-metronome":
      return (
        <>
          <Instructions topic="use-a-metronome" />
        </>
      );
  }
}
