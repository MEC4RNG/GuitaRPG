import type { MusicalEvent, MusicalScore } from "./timing";

export const PRACTICE_BPM_MIN = 30;
export const PRACTICE_BPM_MAX = 240;

export type MusicalLoop = { start: number; end: number };
export type MusicalClock = { time: number; tick: number; ticksPerSecond: number };
export type MusicalTimeline = {
  range: MusicalLoop;
  position: number;
  looping: boolean;
  countInMeasures: number;
};

export type GeneratedAttack =
  | { tick: number; kind: "note"; event: MusicalEvent; endTick: number; sustain: boolean }
  | { tick: number; kind: "click"; accented: boolean };

export function tickAt(clock: MusicalClock, time: number): number {
  return clock.tick + (time - clock.time) * clock.ticksPerSecond;
}

export function timeAt(clock: MusicalClock, tick: number): number {
  return clock.time + (tick - clock.tick) / clock.ticksPerSecond;
}

export function beatTicks(score: MusicalScore): number {
  return (score.ticksPerQuarter * 4) / score.meter.unit;
}

export function countInStart(score: MusicalScore, timeline: MusicalTimeline): number {
  return timeline.position - timeline.countInMeasures * score.meter.beats * beatTicks(score);
}

export function scorePosition(timeline: MusicalTimeline, tick: number): number {
  if (tick < timeline.position) return timeline.position;
  const { range } = timeline;
  if (!timeline.looping) return Math.min(range.end, tick);
  return range.start + ((tick - range.start) % (range.end - range.start));
}

export function countInBeat(
  score: MusicalScore,
  timeline: MusicalTimeline,
  tick: number,
): number | null {
  const start = countInStart(score, timeline);
  if (tick < start || tick >= timeline.position) return null;
  return (Math.floor((tick - start) / beatTicks(score)) % score.meter.beats) + 1;
}

function* clickGrid(
  start: number,
  first: number,
  end: number,
  beat: number,
  beatsPerMeasure: number,
): Generator<GeneratedAttack> {
  for (let index = Math.ceil((first - start) / beat); start + index * beat < end; index++) {
    yield {
      tick: start + index * beat,
      kind: "click",
      accented: index % beatsPerMeasure === 0,
    };
  }
}

/** Half-open tick windows let consecutive scheduler passes share an exact boundary. */
export function* generatedAttacks(
  score: MusicalScore,
  events: readonly MusicalEvent[],
  timeline: MusicalTimeline,
  from: number,
  until: number,
  metronome: boolean,
): Generator<GeneratedAttack> {
  const beat = beatTicks(score);
  const intro = countInStart(score, timeline);
  yield* clickGrid(
    intro,
    Math.max(from, intro),
    Math.min(until, timeline.position),
    beat,
    score.meter.beats,
  );

  const { range } = timeline;
  const first = Math.max(from, timeline.position);
  if (until <= first) return;
  const length = range.end - range.start;
  const firstCycle = timeline.looping ? Math.floor((first - range.start) / length) : 0;
  const lastCycle = timeline.looping ? Math.floor((until - range.start) / length) : 0;

  for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
    const offset = cycle * length;
    const begin = Math.max(range.start + offset, first);
    const end = Math.min(range.end + offset, until);
    const cycleStart = cycle === 0 ? timeline.position : range.start + offset;
    for (const event of events) {
      const onset = event.tick + offset;
      const tick = Math.max(onset, cycleStart);
      const endTick = Math.min(onset + event.durationTicks, range.end + offset);
      if (tick < begin || tick >= end || endTick <= tick || !event.midi.length) continue;
      yield {
        tick,
        kind: "note",
        event,
        endTick,
        sustain: tick > onset,
      };
    }
    if (metronome) yield* clickGrid(offset, begin, end, beat, score.meter.beats);
  }
}
