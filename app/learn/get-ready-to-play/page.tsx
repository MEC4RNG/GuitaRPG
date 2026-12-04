import type { Metadata } from "next";
import Link from "next/link";

import { DisplayTab } from "@/components/workbook-display-tab";
import { getReadyTopics, type GetReadyTopic } from "@/lib/learning-paths/get-ready";
import { learningPathHref } from "@/lib/learning-paths/href";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import { tuningSnapshot } from "@/lib/workbook/document-v1";
import { frereJacquesOpeningTab } from "@/lib/workbook/frere-jacques";
import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import "../first-notes/first-notes.css";
import "./get-ready.css";

export const metadata: Metadata = {
  title: "Get Ready to Play",
  description: "Learn how to hold, tune, and start playing a six-string guitar.",
};
export const dynamic = "force-dynamic";

const standardTuning = tuningSnapshot("standard");
const topics = Object.keys(getReadyTopics) as GetReadyTopic[];

function Topic({ topic, children }: { topic: GetReadyTopic; children: React.ReactNode }) {
  const titleId = topic + "-title";
  return (
    <section
      className="sa-panel get-ready-topic"
      id={topic}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <h2 id={titleId}>{getReadyTopics[topic]}</h2>
      {children}
    </section>
  );
}

export default function GetReadyToPlay() {
  const pathsAvailable = canAccessStudioAtlasPreview();
  return (
    <article className="studio-atlas first-notes get-ready" aria-labelledby="get-ready-title">
      <header className="first-notes-hero">
        <h1 id="get-ready-title">Get Ready to Play</h1>
        <p>
          Get to know your guitar, tune it, and make your first notes ring. Jump to the topics you
          need.
        </p>
        {pathsAvailable ? (
          <Link className="sa-button sa-button--primary" href={learningPathHref("first-notes")}>
            Play Your First Melody
          </Link>
        ) : null}
      </header>
      <div className="get-ready-body">
        <nav className="get-ready-index" aria-label="Get Ready to Play topics">
          <ul>
            {topics.map((topic) => (
              <li key={topic}>
                <a href={"#" + topic}>{getReadyTopics[topic]}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="get-ready-lessons">
          <Topic topic="get-to-know-your-guitar">
            <p>
              The body rests against you. The neck holds the fingerboard, and the headstock holds
              the tuning pegs. The strings run from the bridge on the body to the pegs.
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
                  positions from the nut toward the body. Each metal fret is one semitone higher
                  than the previous position.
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
          </Topic>

          <Topic topic="get-comfortable">
            <ol>
              <li>
                Sit on a stable chair with both feet supported. Rest the guitar body on a leg.
              </li>
              <li>
                Keep the guitar close to your body and angle the neck so you can reach the frets
                without twisting or leaning. Let your lap and torso support the guitar.
              </li>
              <li>
                Let your shoulders drop. Keep your forearms and wrists easy and leave your
                fretting-hand grip light. Adjust your position if you start to tense up.
              </li>
            </ol>
          </Topic>

          <Topic topic="tune-your-guitar">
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
                small increments to raise the pitch. If it is sharp, loosen a little and bring it
                back up to the target.
              </li>
              <li>
                Repeat for all six strings and check them again. If the pitch seems far off or the
                string feels very tight, pause and check the string, peg, and target before
                tightening further.
              </li>
            </ol>
            <Link className="text-link" href="/codex/contexts/standard_tuning">
              Standard Tuning in the Codex
            </Link>
          </Topic>

          <Topic topic="prepare-your-hands">
            <ol>
              <li>
                Hold a pick lightly between your thumb and the side of your index finger. Leave a
                little of the tip showing so it can pass across the string easily.
              </li>
              <li>
                Try plucking with your fingers instead. Use the thumb on a thicker string or the
                index finger on the thinnest string.
              </li>
              <li>
                To fret a note, put your fingertip just behind the metal fret on the headstock side.
                Let your thumb rest lightly behind the neck and use only enough pressure to make the
                note ring.
              </li>
              <li>
                Pluck and listen. If the note buzzes or sounds muted, move your fingertip closer to
                the fret or adjust its angle, then try again.
              </li>
            </ol>
            <Link className="text-link" href="/codex/skills/finger_placement">
              Finger Placement in the Codex
            </Link>
          </Topic>

          <Topic topic="read-guitar-tablature">
            <ol>
              <li>
                The six lines represent the six strings. The highest-pitched string, high E, appears
                on top. The lowest-pitched string, low E, appears at the bottom.
              </li>
              <li>
                Each number tells you which fret to play on its line. A 0 means play the open
                string.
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
              <DisplayTab block={frereJacquesOpeningTab()} numberColumns />
              <audio
                controls
                preload="none"
                src={firstMelodyRecording.src}
                aria-label={firstMelodyRecording.label}
              />
            </div>
          </Topic>
        </div>
      </div>
    </article>
  );
}
