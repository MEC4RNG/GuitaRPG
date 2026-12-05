"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { GuidedQuestExample } from "@/lib/learning-paths/examples";
import { PRACTICE_BPM_MAX, PRACTICE_BPM_MIN } from "@/lib/music/generated-timeline";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import { measureTicks, scoreEvents, type MusicalEvent } from "@/lib/music/timing";
import { useMusicalTransport } from "./use-musical-transport";
import { useRecordingTransport } from "./use-recording-transport";
import { DisplayTab } from "./workbook-display-tab";
import styles from "./interactive-musical-player.module.css";
import referenceStyles from "./guided-quest-reference.module.css";

type Range = { start: number; end: number };
type LoopChoice = { mode: "all" | "measures" | "events"; first: number; last: number };
const fullLoop: LoopChoice = { mode: "all", first: 0, last: 0 };

function loopTicks(
  value: LoopChoice | null,
  events: readonly MusicalEvent[],
  measureLength: number,
  duration: number,
): Range | null {
  if (!value) return null;
  if (value.mode === "all") return { start: 0, end: duration };
  if (value.mode === "measures") {
    return {
      start: value.first * measureLength,
      end: Math.min(duration, (value.last + 1) * measureLength),
    };
  }
  const first = events[value.first];
  const last = events[value.last];
  return first && last ? { start: first.tick, end: last.tick + last.durationTicks } : null;
}

function keepInView(container: HTMLElement, target: HTMLElement) {
  const frame = container.getBoundingClientRect();
  const cursor = target.getBoundingClientRect();
  if (cursor.top < frame.top) container.scrollTop += cursor.top - frame.top - 4;
  if (cursor.bottom > frame.bottom) container.scrollTop += cursor.bottom - frame.bottom + 4;
  const system = target.closest<HTMLElement>(".workbook-display-tab__scroll");
  if (!system) return;
  const bounds = system.getBoundingClientRect();
  if (cursor.left < bounds.left) system.scrollLeft += cursor.left - bounds.left - 4;
  if (cursor.right > bounds.right) system.scrollLeft += cursor.right - bounds.right + 4;
}

export function InteractiveMusicalPlayer({
  example,
  choices,
  readingGuide,
}: {
  example: GuidedQuestExample;
  choices?: ReactNode;
  readingGuide?: ReactNode;
}) {
  const { score, alignment, recording, tab } = example;
  const generated = useMusicalTransport(score);
  const {
    state: recorded,
    controls: recordingControls,
    audioRef,
  } = useRecordingTransport(alignment);
  const [source, setSource] = useState<"recorded" | "generated">("recorded");
  const [tempo, setTempo] = useState(score.bpm);
  const [tempoText, setTempoText] = useState(String(score.bpm));
  const [loop, setLoop] = useState<LoopChoice | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [click, setClick] = useState(false);
  const [countIn, setCountIn] = useState(1);
  const [volume, setVolume] = useState(0.75);
  const tabFrame = useRef<HTMLDivElement>(null);
  const events = useMemo(() => scoreEvents(score), [score]);
  const measureLength = measureTicks(score);
  const measureCount = Math.ceil(score.durationTicks / measureLength);
  const synth = source === "generated";
  const active = synth ? generated.activeEventId : recorded.activeEventId;
  const activeTab = events.find((event) => event.id === active)?.tabEventId ?? null;
  const selectedTab = events.find((event) => event.id === selectedEvent)?.tabEventId ?? null;
  const canSeekRecording = recorded.alignmentAvailable;
  const recordingLoop = useMemo(() => {
    if (!loop || !alignment) return null;
    if (loop.mode === "all") return alignment.bounds;
    const range = loopTicks(loop, events, measureLength, score.durationTicks);
    if (!range) return null;
    const first = events.find((event) => event.tick >= range.start);
    const last = events.findLast((event) => event.tick < range.end);
    const start = alignment.cues.find((cue) => cue.eventId === first?.id)?.start;
    const end = alignment.cues.find((cue) => cue.eventId === last?.id)?.end;
    return start !== undefined && end !== undefined && end > start ? { start, end } : null;
  }, [alignment, events, loop, measureLength, score.durationTicks]);

  useEffect(() => {
    if (!synth && canSeekRecording) recordingControls.setLoop(recordingLoop);
  }, [canSeekRecording, recordingControls, recordingLoop, synth]);

  useEffect(() => {
    const frame = tabFrame.current;
    const cursor = frame?.querySelector<HTMLElement>("th[data-playhead]");
    if (frame && cursor && activeTab) keepInView(frame, cursor);
  }, [activeTab]);

  function updateTempo(value: number) {
    const next = Math.min(PRACTICE_BPM_MAX, Math.max(PRACTICE_BPM_MIN, Math.round(value)));
    setTempo(next);
    setTempoText(String(next));
    generated.setTempo(next);
  }

  function commitTempo() {
    const proposed = Number(tempoText);
    if (!tempoText.trim() || !Number.isFinite(proposed)) {
      setTempoText(String(tempo));
      return;
    }
    updateTempo(proposed);
  }

  function updateLoop(value: LoopChoice | null) {
    setLoop(value);
    generated.setLoop(loopTicks(value, events, measureLength, score.durationTicks));
  }

  function switchSource(next: typeof source) {
    if (next === source) return;
    stopMusicalPlayback();
    if (next === "recorded" && !alignment && loop && loop.mode !== "all") updateLoop(fullLoop);
    setSelectedEvent(null);
    setSource(next);
  }

  function seek(eventId: string) {
    const event = events.find((item) => item.id === eventId);
    if (!event) return;
    setSelectedEvent(eventId);
    if (synth) generated.seek(event.tick);
    else recordingControls.seekToEvent(eventId);
  }

  function playGenerated(restart = false) {
    generated.setCountIn(countIn);
    generated.setVolume(volume);
    if (restart) void generated.restart();
    else void generated.play();
  }

  const selectableCount = loop?.mode === "measures" ? measureCount : events.length;
  const rangeEnabled = synth || canSeekRecording;
  const nativeBpm = alignment?.verifiedBpm;
  const nativeSpeed = nativeBpm
    ? `${formatNumber(nativeBpm * recorded.rate)} BPM`
    : `${Math.round(recorded.rate * 100)}%`;

  return (
    <div className={styles.player}>
      <div ref={tabFrame} className={`${referenceStyles.sheet} ${styles.tabFrame}`}>
        <DisplayTab
          block={tab}
          numberColumns
          playback={
            rangeEnabled
              ? {
                  activeTabEventId: activeTab,
                  selectedTabEventId: selectedTab,
                  onSelect: (tabEventId) => {
                    const event = events.find((item) => item.tabEventId === tabEventId);
                    if (event) seek(event.id);
                  },
                }
              : undefined
          }
        />
      </div>
      {readingGuide}
      <div className={styles.controls} role="region" aria-label="Objective recording">
        {choices}
        <div className={styles.row} role="group" aria-label="Playback source">
          <button type="button" aria-pressed={!synth} onClick={() => switchSource("recorded")}>
            Recorded example
          </button>
          <button type="button" aria-pressed={synth} onClick={() => switchSource("generated")}>
            Synthesized example
          </button>
        </div>
        {synth ? (
          <>
            <div className={styles.row}>
              <button
                type="button"
                disabled={generated.starting}
                onClick={() => (generated.playing ? generated.pause() : playGenerated())}
              >
                {generated.playing
                  ? "Pause"
                  : generated.position > 0 && generated.position < score.durationTicks
                    ? "Resume"
                    : "Play"}
              </button>
              <button type="button" onClick={() => playGenerated(true)}>
                Restart
              </button>
            </div>
            <div className={styles.tempo}>
              <label>
                Practice BPM
                <input
                  type="number"
                  min={PRACTICE_BPM_MIN}
                  max={PRACTICE_BPM_MAX}
                  step={1}
                  value={tempoText}
                  onChange={(event) => setTempoText(event.target.value)}
                  onBlur={commitTempo}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitTempo();
                    }
                  }}
                />
              </label>
              <label>
                Practice tempo
                <input
                  type="range"
                  min={PRACTICE_BPM_MIN}
                  max={PRACTICE_BPM_MAX}
                  value={tempo}
                  onChange={(event) => updateTempo(Number(event.target.value))}
                />
              </label>
              <button type="button" onClick={() => updateTempo(score.bpm)}>
                Reset to {score.bpm} BPM
              </button>
            </div>
            <p role="status" className={styles.status}>
              {generated.error ??
                (generated.countInBeat !== null
                  ? `Count-in beat ${generated.countInBeat}`
                  : generated.playing
                    ? "Playing synthesized example"
                    : `Original practice tempo ${score.bpm} BPM`)}
            </p>
          </>
        ) : (
          <>
            <audio
              ref={audioRef}
              controls
              preload="metadata"
              loop={loop?.mode === "all"}
              src={recording.src}
              aria-label={recording.label}
            >
              <a href={recording.src}>Open the recording</a>
            </audio>
            <div className={styles.tempo}>
              <label>
                {nativeBpm ? "Recording tempo" : "Recording speed"} · {nativeSpeed}
                <input
                  aria-label={nativeBpm ? "Recording tempo" : "Recording speed"}
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  value={recorded.rate}
                  disabled={!recorded.canAdjustRate}
                  onChange={(event) => recordingControls.setRate(Number(event.target.value))}
                />
              </label>
              <button
                type="button"
                disabled={!recorded.canAdjustRate}
                onClick={() => recordingControls.setRate(1)}
              >
                Reset {nativeBpm ? `to ${nativeBpm} BPM` : "recording speed"}
              </button>
              <button type="button" onClick={() => void recordingControls.restart()}>
                Restart
              </button>
            </div>
            {recorded.status && (
              <p role="status" className={styles.status}>
                {recorded.status}
              </p>
            )}
            {!recorded.canAdjustRate && (
              <p className={styles.status}>Pitch-preserving speed control is unavailable here.</p>
            )}
            {recorded.duration !== null && !canSeekRecording && (
              <p className={styles.status}>Timing cues are unavailable for this recording.</p>
            )}
          </>
        )}
        <div className={styles.row}>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={loop !== null}
              onChange={(event) => updateLoop(event.target.checked ? fullLoop : null)}
            />
            {synth ? "Loop synthesized example" : "Loop recording"}
          </label>
          {rangeEnabled && (
            <label>
              Seek to event
              <select value={selectedEvent ?? ""} onChange={(event) => seek(event.target.value)}>
                <option value="" disabled>
                  Choose a position
                </option>
                {events.map((event, index) => (
                  <option key={event.id} value={event.id}>
                    {index + 1} · Measure {Math.floor(event.tick / measureLength) + 1}
                    {event.midi.length ? "" : " · Rest"}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {loop && rangeEnabled && (
          <div className={styles.row}>
            <label>
              Loop range
              <select
                value={loop.mode}
                onChange={(event) =>
                  updateLoop({ mode: event.target.value as LoopChoice["mode"], first: 0, last: 0 })
                }
              >
                <option value="all">Whole example</option>
                <option value="measures">Selected measures</option>
                <option value="events">Selected events</option>
              </select>
            </label>
            {loop.mode !== "all" && (
              <>
                <label>
                  {loop.mode === "measures" ? "First measure" : "First event"}
                  <select
                    value={loop.first}
                    onChange={(event) => {
                      const first = Number(event.target.value);
                      updateLoop({ ...loop, first, last: Math.max(first, loop.last) });
                    }}
                  >
                    {Array.from({ length: selectableCount }, (_, index) => (
                      <option key={index} value={index}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {loop.mode === "measures" ? "Last measure" : "Last event"}
                  <select
                    value={loop.last}
                    onChange={(event) => updateLoop({ ...loop, last: Number(event.target.value) })}
                  >
                    {Array.from({ length: selectableCount }, (_, index) => (
                      <option key={index} value={index} disabled={index < loop.first}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>
        )}
        {synth && (
          <div className={styles.row}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={click}
                onChange={(event) => {
                  setClick(event.target.checked);
                  generated.setMetronome(event.target.checked);
                }}
              />
              Metronome
            </label>
            <label>
              Count-in
              <select
                value={countIn}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setCountIn(next);
                  generated.setCountIn(next);
                }}
              >
                <option value={0}>Off</option>
                <option value={1}>1 measure</option>
                <option value={2}>2 measures</option>
              </select>
            </label>
            <label>
              Synthesized volume
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setVolume(next);
                  generated.setVolume(next);
                }}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
}
