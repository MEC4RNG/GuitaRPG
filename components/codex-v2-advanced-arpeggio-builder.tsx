"use client";

import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  builderReducer,
  buildPhrasePlayback,
  initialBuilderState,
  resolveArpeggioSteps,
  type BuilderAction,
  type BuilderState,
} from "@/lib/codex/v2/advanced-arpeggio-builder";
import { ARPEGGIO_SUBDIVISIONS, type ArpeggioSubdivision } from "@/lib/codex/v2/arpeggio-sequencer";
import {
  ARPEGGIO_CHORDS,
  arpeggioPositions,
  arpeggioTones,
  type ArpeggioPosition,
  type ArpeggioQuality,
} from "@/lib/codex/v2/expanded-arpeggios";
import {
  CHROMATIC_ROOTS,
  TUNINGS,
  rootForPitchClass,
  type FretboardRoot,
  type FretboardTuning,
} from "@/lib/codex/v2/fretboard-engine";
import { useArpeggioBuilderPlayback } from "./use-arpeggio-builder-playback";
import { WorkbookSave } from "./workbook-save";
import {
  arpeggioWorkbookDocument,
  MAX_WORKBOOK_ARPEGGIO_STEPS,
  type WorkbookArpeggioPhrase,
} from "@/lib/workbook/arpeggio-phrase";
import styles from "./codex-v2-advanced-arpeggio-builder.module.css";

const strings = [1, 2, 3, 4, 5, 6] as const;
const ranges = ["0-12", "0-15", "0-17", "0-24", "0-5", "5-9", "9-15", "12-17", "12-24"];
const rangesBySpan = ranges
  .map((value) => {
    const [low, high] = value.split("-").map(Number);
    return { value, low, high };
  })
  .sort((a, b) => a.high - a.low - (b.high - b.low));
type Mode = "shape" | "sequence";

function location(position: ArpeggioPosition) {
  return `${position.note}, degree ${position.degree}, string ${position.stringNumber}, fret ${position.fret}`;
}

function navigateBoard(event: KeyboardEvent<HTMLButtonElement>) {
  const button = event.currentTarget;
  const row = button.closest("tr");
  if (!row) return;
  const cells = Array.from(row.querySelectorAll<HTMLButtonElement>("button[data-fret]"));
  const next = cells.indexOf(button);
  let target: HTMLButtonElement | undefined;
  switch (event.key) {
    case "Home":
      target = cells[0];
      break;
    case "End":
      target = cells[cells.length - 1];
      break;
    case "ArrowRight":
      target = cells[next + 1];
      break;
    case "ArrowLeft":
      target = cells[next - 1];
      break;
    case "ArrowUp":
    case "ArrowDown": {
      const rows = Array.from(row.parentElement?.querySelectorAll("tr") ?? []);
      const direction = event.key === "ArrowUp" ? -1 : 1;
      for (let i = rows.indexOf(row) + direction; rows[i] && !target; i += direction) {
        const candidates = Array.from(
          rows[i].querySelectorAll<HTMLButtonElement>("button[data-fret]"),
        );
        const distance = (cell: HTMLButtonElement) =>
          Math.abs(Number(cell.dataset.fret) - Number(button.dataset.fret));
        target = candidates.sort((a, b) => distance(a) - distance(b))[0];
      }
      break;
    }
    default:
      return;
  }
  event.preventDefault();
  target?.focus();
}

export function CodexV2AdvancedArpeggioBuilder({
  initialPhrase,
}: {
  initialPhrase?: WorkbookArpeggioPhrase;
}) {
  const [root, setRoot] = useState<FretboardRoot>(initialPhrase?.root ?? "C");
  const [quality, setQuality] = useState<ArpeggioQuality>(initialPhrase?.quality ?? "major");
  const [tuning, setTuning] = useState<FretboardTuning>(initialPhrase?.tuning ?? "standard");
  const source = [root, quality, tuning].join("/");
  const [mode, setMode] = useState<Mode>("sequence");
  const [range, setRange] = useState(() => {
    if (!initialPhrase) return "0-12";
    return (
      rangesBySpan.find(({ low, high }) =>
        initialPhrase.steps.every(({ fret }) => fret >= low && fret <= high),
      )?.value ?? "0-24"
    );
  });
  const [activeStrings, setActiveStrings] = useState<readonly number[]>(strings);
  const [degree, setDegree] = useState<string | null>(null);
  const [focusCell, setFocusCell] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, BuilderState>>(() => {
    if (!initialPhrase) return {};
    return {
      [source + "/sequence"]: {
        ...initialBuilderState,
        sequence: resolveArpeggioSteps(initialPhrase),
      },
    };
  });
  const [selectedStep, setSelectedStep] = useState(0);
  const [bpm, setBpm] = useState(initialPhrase?.bpm ?? 80);
  const [tempoText, setTempoText] = useState(String(bpm));
  const [subdivision, setSubdivision] = useState<ArpeggioSubdivision>(
    initialPhrase?.subdivision ?? "eighth",
  );
  const [loop, setLoop] = useState(initialPhrase?.loop ?? false);
  const playback = useArpeggioBuilderPlayback();
  const boardRef = useRef<HTMLDivElement>(null);

  // Keep each instrument/chord draft in memory while the player explores another source.
  // Each mode has its own undo history, so Undo always affects the visible editor.
  const key = source + "/" + mode;
  const draft = drafts[key] ?? initialBuilderState;
  const shape = drafts[source + "/shape"]?.shape ?? initialBuilderState.shape;
  const sequence = drafts[source + "/sequence"]?.sequence ?? initialBuilderState.sequence;
  const index = Math.min(selectedStep, sequence.length - 1);
  const [low, high] = range.split("-").map(Number);
  const frets = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const tones = useMemo(() => arpeggioTones(root, quality), [root, quality]);
  const positions = useMemo(
    () =>
      arpeggioPositions(root, quality, tuning, activeStrings, low, high).filter(
        (position) => degree === null || position.degree === degree,
      ),
    [root, quality, tuning, activeStrings, low, high, degree],
  );
  const board = new Map(positions.map((position) => [position.id, position]));
  const tabStop = focusCell && board.has(focusCell) ? focusCell : positions[0]?.id;
  const shapeIds = new Set(shape.map((position) => position.id));
  const order = useMemo(() => {
    const steps = new Map<string, number[]>();
    sequence.forEach((position, i) => {
      const visits = steps.get(position.id);
      if (visits) visits.push(i + 1);
      else steps.set(position.id, [i + 1]);
    });
    return steps;
  }, [sequence]);
  const sounding = playback.activeStep === null ? null : sequence[playback.activeStep]?.id;
  const tempoNumber = Number(tempoText);
  const validTempo = Number.isInteger(tempoNumber) && tempoNumber >= 40 && tempoNumber <= 200;
  const phrase = useMemo<WorkbookArpeggioPhrase | null>(() => {
    if (!validTempo || !sequence.length || sequence.length > MAX_WORKBOOK_ARPEGGIO_STEPS)
      return null;
    return {
      root,
      quality,
      tuning,
      subdivision,
      bpm,
      loop,
      steps: sequence.map(({ stringNumber, fret }) => ({ stringNumber, fret })),
    };
  }, [validTempo, sequence, root, quality, tuning, subdivision, bpm, loop]);

  function edit(action: BuilderAction) {
    setDrafts((all) => ({
      ...all,
      [key]: builderReducer(all[key] ?? initialBuilderState, action),
    }));
  }
  function changeSource(change: () => void) {
    playback.stop();
    setDegree(null);
    setSelectedStep(0);
    setFocusCell(null);
    change();
  }
  function choose(position: ArpeggioPosition) {
    void playback.audition(position.midi);
    if (mode === "shape") {
      edit({ type: "toggle", position });
    } else {
      edit({ type: "append", position });
      setSelectedStep(sequence.length);
    }
  }
  function loadSweep() {
    const mapped = arpeggioPositions("C", "major", "standard", strings, 12, 17);
    const ids = ["s5-f15", "s4-f14", "s3-f12", "s2-f13", "s1-f12", "s1-f15"];
    const ascending = ids.map((id) => mapped.find((position) => position.id === id)!);
    const positions = [...ascending, ...ascending.slice(0, -1).reverse()];
    editPhrase({ type: "appendPhrase", positions }, 0);
    boardRef.current?.focus({ preventScroll: true });
    setFocusCell(ids[0]);
    setRange("12-17");
    setActiveStrings(strings);
    setDegree(null);
  }
  function editPhrase(action: BuilderAction, nextIndex = index) {
    playback.stop();
    edit(action);
    setSelectedStep(Math.max(0, nextIndex));
  }

  return (
    <section aria-label="Advanced Arpeggio Builder" className={`cv2-interactive ${styles.builder}`}>
      <h1>Advanced Arpeggio Builder</h1>
      <div className={styles.modes} role="group" aria-label="Builder mode">
        {(["shape", "sequence"] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={mode === value}
            onClick={() => {
              playback.stop();
              setMode(value);
            }}
          >
            {value === "shape" ? "Shape builder" : "Sequence builder"}
          </button>
        ))}
      </div>
      <div className={`cv2-arpeggio-controls ${styles.controls}`}>
        <label>
          Chord root
          <select
            aria-label="Builder chord root"
            value={root}
            onChange={(event) => changeSource(() => setRoot(event.target.value as FretboardRoot))}
          >
            {CHROMATIC_ROOTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Chord quality
          <select
            aria-label="Builder chord quality"
            value={quality}
            onChange={(event) =>
              changeSource(() => setQuality(event.target.value as ArpeggioQuality))
            }
          >
            {(Object.keys(ARPEGGIO_CHORDS) as ArpeggioQuality[]).map((item) => (
              <option key={item} value={item}>
                {ARPEGGIO_CHORDS[item].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tuning
          <select
            aria-label="Builder tuning"
            title={TUNINGS[tuning].title}
            value={tuning}
            onChange={(event) =>
              changeSource(() => setTuning(event.target.value as FretboardTuning))
            }
          >
            {(Object.keys(TUNINGS) as FretboardTuning[]).map((item) => (
              <option key={item} value={item}>
                {TUNINGS[item].title.split(" · ")[0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fret range
          <select
            aria-label="Builder fret range"
            value={range}
            onChange={(event) => setRange(event.target.value)}
          >
            {ranges.map((item) => (
              <option key={item} value={item}>
                {item.replace("-", "–")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.filters}>
        <div role="group" aria-label="Isolate a chord degree" className={styles.degreeRow}>
          <strong>Degrees</strong>
          <button type="button" aria-pressed={degree === null} onClick={() => setDegree(null)}>
            All
          </button>
          {tones.map((tone) => (
            <button
              type="button"
              key={tone.degree}
              aria-label={`Isolate degree ${tone.degree}, ${tone.name}`}
              aria-pressed={degree === tone.degree}
              onClick={() => setDegree(degree === tone.degree ? null : tone.degree)}
            >
              {tone.degree} · {tone.name}
            </button>
          ))}
        </div>
        <details className={styles.strings}>
          <summary>Strings · {activeStrings.length}/6</summary>
          <div role="group" aria-label="Visible strings" className={styles.degreeRow}>
            {strings.map((s) => (
              <button
                type="button"
                key={s}
                aria-label={`Show string ${s}`}
                aria-pressed={activeStrings.includes(s)}
                onClick={() =>
                  setActiveStrings((previous) =>
                    previous.includes(s) ? previous.filter((item) => item !== s) : [...previous, s],
                  )
                }
              >
                {s}
              </button>
            ))}
          </div>
        </details>
      </div>
      <div className={`cv2-arpeggio-playback ${styles.instruction}`}>
        <p>
          {mode === "shape"
            ? "Tap a chord tone to add it to your shape. Tap it again to remove it. Your shape stays marked when you switch to Sequence builder."
            : "Tap the frets in playing order. Each tap adds one step, including a return to the same fret."}
        </p>
        {mode === "sequence" &&
          !sequence.length &&
          root === "C" &&
          quality === "major" &&
          tuning === "standard" && (
            <button type="button" onClick={loadSweep}>
              Try C-major sweep
            </button>
          )}
      </div>
      <div
        ref={boardRef}
        role="region"
        aria-label="Builder fretboard"
        className="cv2-fretboard-scroll"
        tabIndex={positions.length ? -1 : 0}
      >
        <table
          aria-label="Mapped chord tones"
          className={`cv2-fretboard-table ${styles.board}`}
          data-compact={frets.length <= 13}
          style={{ "--board-width": `${58 + frets.length * 49}px` } as CSSProperties}
        >
          <thead>
            <tr>
              <th scope="col">String</th>
              {frets.map((fret) => (
                <th key={fret} scope="col">
                  {fret === 0 ? "Open" : fret}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {strings.map((s) => (
              <tr key={s}>
                <th scope="row">
                  {s} · {rootForPitchClass(TUNINGS[tuning].openLowToHigh[6 - s])}
                </th>
                {frets.map((fret) => {
                  const position = board.get(`s${s}-f${fret}`);
                  if (!position)
                    return (
                      <td key={fret}>
                        <span className={styles.wire} aria-hidden="true" />
                      </td>
                    );
                  const visits = mode === "sequence" ? order.get(position.id) : undefined;
                  const isShape = shapeIds.has(position.id);
                  const label = location(position);
                  return (
                    <td key={fret}>
                      <button
                        type="button"
                        data-position={position.id}
                        data-fret={fret}
                        data-shape={isShape}
                        data-sequenced={!!visits}
                        data-playing={position.id === sounding}
                        className={`cv2-fretboard-cell is-scale-degree ${styles.note}`}
                        tabIndex={tabStop === position.id ? 0 : -1}
                        onFocus={() => setFocusCell(position.id)}
                        aria-label={
                          mode === "shape"
                            ? label
                            : `Append ${label}${visits ? ", steps " + visits.join(", ") : ""}`
                        }
                        aria-pressed={mode === "shape" ? isShape : undefined}
                        title={visits ? label + " · steps " + visits.join(", ") : label}
                        onKeyDown={navigateBoard}
                        onClick={() => choose(position)}
                      >
                        <b>{position.degree}</b>
                        <small>{position.note}</small>
                        {visits && (
                          <span
                            className={styles.order}
                          >{`#${visits.slice(0, 2).join(",")}${visits.length > 2 ? "+" : ""}`}</span>
                        )}
                        {isShape && (
                          <span className={styles.shapeMark} aria-hidden="true">
                            ◆
                          </span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!positions.length && (
        <p role="status">Select a string or a wider fret range to reveal chord tones.</p>
      )}
      {mode === "shape" ? (
        <div className={styles.editor}>
          <strong aria-live="polite" aria-atomic="true">
            Shape · {shape.length} {shape.length === 1 ? "position" : "positions"}
          </strong>
          {shape.length > 0 && (
            <ul aria-label="Selected shape positions" className={styles.shapeList}>
              {shape.map((position) => (
                <li key={position.id}>
                  {position.note} · string {position.stringNumber}, fret {position.fret}
                </li>
              ))}
            </ul>
          )}
          <div className="cv2-arpeggio-playback">
            <button
              type="button"
              disabled={!draft.history.length}
              onClick={() => editPhrase({ type: "undo" })}
            >
              Undo
            </button>
            <button
              type="button"
              disabled={!shape.length}
              onClick={() => editPhrase({ type: "clearShape" })}
            >
              Clear shape
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.editor}>
          <div className="cv2-arpeggio-heading">
            <strong>Sequence tablature</strong>
            <span aria-live="polite" aria-atomic="true">
              {sequence.length} {sequence.length === 1 ? "step" : "steps"}
            </span>
          </div>
          {sequence.length === 0 ? (
            <p>Your first fretboard tap starts the tablature.</p>
          ) : (
            <>
              <div
                className="cv2-fretboard-scroll"
                role="region"
                aria-label="Sequence steps and tablature"
                tabIndex={0}
              >
                <table
                  aria-label="Builder tablature"
                  className={`cv2-arpeggio-tab ${styles.tab}`}
                  style={{ minWidth: 56 + sequence.length * 48 }}
                >
                  <thead>
                    <tr>
                      <th scope="col">Step</th>
                      {sequence.map((position, i) => (
                        <th scope="col" key={i}>
                          <button
                            type="button"
                            aria-pressed={index === i}
                            aria-label={`Edit step ${i + 1}, ${location(position)}`}
                            onClick={() => setSelectedStep(i)}
                          >
                            {i + 1}
                            <small>{position.note}</small>
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {strings.map((s) => (
                      <tr key={s}>
                        <th scope="row">
                          {s} · {rootForPitchClass(TUNINGS[tuning].openLowToHigh[6 - s])}
                        </th>
                        {sequence.map((position, i) => (
                          <td
                            key={i}
                            data-selected={i === index}
                            className={playback.activeStep === i ? "is-active" : undefined}
                          >
                            {position.stringNumber === s ? position.fret : "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Editing step {index + 1} · {location(sequence[index])}
              </p>
              <div className="cv2-arpeggio-playback" role="group" aria-label="Edit selected step">
                <button
                  type="button"
                  disabled={index <= 0}
                  onClick={() =>
                    editPhrase({ type: "move", from: index, to: index - 1 }, index - 1)
                  }
                >
                  Move earlier
                </button>
                <button
                  type="button"
                  disabled={index >= sequence.length - 1}
                  onClick={() =>
                    editPhrase({ type: "move", from: index, to: index + 1 }, index + 1)
                  }
                >
                  Move later
                </button>
                <button
                  type="button"
                  onClick={() => editPhrase({ type: "duplicate", index }, index + 1)}
                >
                  Duplicate step
                </button>
                <button type="button" onClick={() => editPhrase({ type: "remove", index })}>
                  Remove step
                </button>
              </div>
            </>
          )}
          <div className="cv2-arpeggio-playback" role="group" aria-label="Edit sequence">
            <button
              type="button"
              disabled={!draft.history.length}
              onClick={() => editPhrase({ type: "undo" })}
            >
              Undo
            </button>
            <button
              type="button"
              disabled={sequence.length < 2}
              onClick={() => editPhrase({ type: "reverse" }, sequence.length - 1 - index)}
            >
              Reverse
            </button>
            <button
              type="button"
              disabled={!sequence.length}
              onClick={() => editPhrase({ type: "clearSequence" }, 0)}
            >
              Clear sequence
            </button>
          </div>
          <div className={`cv2-arpeggio-controls ${styles.controls}`}>
            <label>
              Tempo · BPM
              <input
                type="number"
                inputMode="numeric"
                min={40}
                max={200}
                step={1}
                aria-label="Builder tempo BPM"
                aria-invalid={!validTempo}
                value={tempoText}
                onChange={(event) => {
                  playback.stop();
                  const value = event.target.value;
                  setTempoText(value);
                  const numeric = Number(value);
                  if (Number.isInteger(numeric) && numeric >= 40 && numeric <= 200) setBpm(numeric);
                }}
                onBlur={() => setTempoText(String(bpm))}
              />
              {!validTempo && <small>Enter a whole number from 40–200.</small>}
            </label>
            <label>
              Subdivision
              <select
                aria-label="Builder subdivision"
                value={subdivision}
                onChange={(event) => {
                  playback.stop();
                  setSubdivision(event.target.value as ArpeggioSubdivision);
                }}
              >
                {(Object.keys(ARPEGGIO_SUBDIVISIONS) as ArpeggioSubdivision[]).map((item) => (
                  <option key={item} value={item}>
                    {ARPEGGIO_SUBDIVISIONS[item].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="cv2-arpeggio-playback">
            <button
              type="button"
              className={styles.play}
              disabled={!sequence.length || playback.playing || !validTempo}
              onClick={() =>
                void playback.play(buildPhrasePlayback(sequence, subdivision, bpm), loop)
              }
            >
              Play sequence
            </button>
            <button type="button" disabled={!playback.playing} onClick={playback.stop}>
              Stop
            </button>
            <label>
              <input
                type="checkbox"
                checked={loop}
                onChange={(event) => {
                  playback.stop();
                  setLoop(event.target.checked);
                }}
              />
              Loop sequence
            </label>
          </div>
        </div>
      )}
      <div hidden={mode !== "sequence"}>
        <WorkbookSave
          noun="arpeggio"
          defaultTitle={`${root} ${ARPEGGIO_CHORDS[quality].label.toLowerCase()} arpeggio`}
          createDocument={phrase ? () => arpeggioWorkbookDocument(phrase) : null}
        />
        {sequence.length > MAX_WORKBOOK_ARPEGGIO_STEPS && (
          <p role="status">
            A workbook arpeggio can hold up to {MAX_WORKBOOK_ARPEGGIO_STEPS} steps.
          </p>
        )}
      </div>
      <span role="status" className={styles.status}>
        {playback.status}
      </span>
    </section>
  );
}
