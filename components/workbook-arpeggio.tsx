import Link from "next/link";
import styles from "./workbook-arpeggio.module.css";
import { ARPEGGIO_SUBDIVISIONS } from "@/lib/codex/v2/arpeggio-sequencer";
import { ARPEGGIO_CHORDS } from "@/lib/codex/v2/expanded-arpeggios";
import { TUNINGS, rootForPitchClass } from "@/lib/codex/v2/fretboard-engine";
import type { WorkbookArpeggioPhrase } from "@/lib/workbook/arpeggio-phrase";

export function WorkbookArpeggioLink({ pageId }: { pageId: string }) {
  return (
    <Link
      className="text-link"
      href={`/prototype/codex-v2/advanced-arpeggio-builder?workbookPage=${encodeURIComponent(pageId)}`}
    >
      Open in Advanced Arpeggio Builder
    </Link>
  );
}

export function WorkbookArpeggioTab({ phrase }: { phrase: WorkbookArpeggioPhrase }) {
  const tuning = TUNINGS[phrase.tuning];
  const stepsPerLine = 16;
  return (
    <figure className={styles.phrase}>
      <figcaption>
        <strong>
          {phrase.root} {ARPEGGIO_CHORDS[phrase.quality].label} arpeggio
        </strong>
        <p>
          {tuning.title} · {ARPEGGIO_SUBDIVISIONS[phrase.subdivision].label} · {phrase.bpm} BPM ·{" "}
          {phrase.loop ? "Loop on" : "Loop off"}
        </p>
      </figcaption>
      <div className="workbook-tab-systems">
        {Array.from({ length: Math.ceil(phrase.steps.length / stepsPerLine) }, (_, line) => {
          const start = line * stepsPerLine;
          const steps = phrase.steps.slice(start, start + stepsPerLine);
          const label = `Arpeggio tablature, steps ${start + 1}–${start + steps.length}`;
          return (
            <div
              key={start}
              className="workbook-tab-scroll"
              role="region"
              aria-label={label}
              tabIndex={0}
            >
              <table className={styles.tab} aria-label={label}>
                <thead>
                  <tr>
                    <th scope="col">Step</th>
                    {steps.map((_, i) => (
                      <th scope="col" key={i}>
                        {start + i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6].map((s) => (
                    <tr key={s}>
                      <th scope="row">
                        {s} · {rootForPitchClass(tuning.openLowToHigh[6 - s])}
                      </th>
                      {steps.map((step, i) => (
                        <td key={i}>
                          {s === step.stringNumber ? <strong>{step.fret}</strong> : "–"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
