export type MusicalEvent = {
  /** A stable occurrence ID. Repetitions can reference the same tab event. */
  id: string;
  tabEventId: string;
  tick: number;
  durationTicks: number;
  /** Simultaneous sounding pitches. An empty array represents an explicit rest. */
  midi: readonly number[];
  articulation?: string;
};

export type MusicalScore = {
  version: 1;
  id: string;
  /** The example's recommended quarter-note tempo. Practice tempo is transport state. */
  bpm: number;
  ticksPerQuarter: number;
  meter: { beats: number; unit: number };
  durationTicks: number;
  tracks: readonly { id: string; events: readonly MusicalEvent[] }[];
};

export type RecordingAlignment = {
  /** Recording positions are measured in original media seconds, independent of playback rate. */
  cues: readonly { eventId: string; start: number; end: number }[];
  bounds: { start: number; end: number };
  verifiedBpm?: number;
};

export function measureTicks(score: MusicalScore): number {
  return (score.ticksPerQuarter * score.meter.beats * 4) / score.meter.unit;
}

export function scoreEvents(score: MusicalScore): MusicalEvent[] {
  return score.tracks
    .flatMap((track) => track.events)
    .sort((left, right) => left.tick - right.tick);
}

export function eventAtTick(events: readonly MusicalEvent[], tick: number) {
  return events.findLast((event) => tick >= event.tick && tick < event.tick + event.durationTicks);
}

function positiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function assertMusicalScore(score: MusicalScore): void {
  if (
    score.version !== 1 ||
    !score.id.trim() ||
    !Number.isFinite(score.bpm) ||
    score.bpm <= 0 ||
    !positiveInteger(score.ticksPerQuarter) ||
    !positiveInteger(score.meter.beats) ||
    ![1, 2, 4, 8, 16, 32].includes(score.meter.unit) ||
    !positiveInteger(measureTicks(score)) ||
    !positiveInteger(score.durationTicks) ||
    !score.tracks.length
  ) {
    throw new Error(`Invalid musical score: ${score.id}`);
  }

  const trackIds = new Set<string>();
  const eventIds = new Set<string>();
  for (const track of score.tracks) {
    if (!track.id.trim() || trackIds.has(track.id) || !track.events.length) {
      throw new Error(`Invalid musical track: ${track.id}`);
    }
    trackIds.add(track.id);
    let previousEnd = 0;
    for (const event of track.events) {
      const end = event.tick + event.durationTicks;
      if (
        !event.id.trim() ||
        eventIds.has(event.id) ||
        !event.tabEventId.trim() ||
        !Number.isSafeInteger(event.tick) ||
        event.tick < previousEnd ||
        !positiveInteger(event.durationTicks) ||
        end > score.durationTicks ||
        event.midi.some((pitch) => !Number.isInteger(pitch) || pitch < 0 || pitch > 127)
      ) {
        throw new Error(`Invalid musical event: ${event.id}`);
      }
      eventIds.add(event.id);
      previousEnd = end;
    }
  }
}

export function assertRecordingAlignment(score: MusicalScore, alignment: RecordingAlignment): void {
  const { bounds, cues, verifiedBpm } = alignment;
  if (
    !Number.isFinite(bounds.start) ||
    bounds.start < 0 ||
    !Number.isFinite(bounds.end) ||
    bounds.end <= bounds.start ||
    (verifiedBpm !== undefined && (!Number.isFinite(verifiedBpm) || verifiedBpm <= 0)) ||
    !cues.length
  ) {
    throw new Error(`Invalid recording bounds: ${score.id}`);
  }

  const eventIds = new Set(scoreEvents(score).map((event) => event.id));
  let previousStart = bounds.start;
  for (const cue of cues) {
    if (
      !eventIds.delete(cue.eventId) ||
      !Number.isFinite(cue.start) ||
      cue.start < previousStart ||
      !Number.isFinite(cue.end) ||
      cue.end <= cue.start ||
      cue.end > bounds.end
    ) {
      throw new Error(`Invalid recording cue: ${cue.eventId}`);
    }
    previousStart = cue.start;
  }
}
