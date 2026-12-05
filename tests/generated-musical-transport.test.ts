import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  countInBeat,
  generatedAttacks,
  scorePosition,
  tickAt,
  timeAt,
  type MusicalTimeline,
} from "@/lib/music/generated-timeline";
import { GeneratedMusicalTransport } from "@/lib/music/generated-transport";
import {
  claimMusicalPlayback,
  ownsMusicalPlayback,
  releaseMusicalPlayback,
  stopMusicalPlayback,
} from "@/lib/music/playback-owner";
import { scoreEvents, type MusicalScore } from "@/lib/music/timing";

const score: MusicalScore = {
  version: 1,
  id: "transport-fixture",
  bpm: 120,
  ticksPerQuarter: 480,
  meter: { beats: 4, unit: 4 },
  durationTicks: 1920,
  tracks: [
    {
      id: "lead",
      events: [
        { id: "chord", tabEventId: "1", tick: 0, durationTicks: 480, midi: [40, 47, 52] },
        { id: "rest", tabEventId: "2", tick: 480, durationTicks: 240, midi: [] },
        { id: "eighth", tabEventId: "3", tick: 720, durationTicks: 240, midi: [57] },
        {
          id: "repeated chord",
          tabEventId: "1",
          tick: 960,
          durationTicks: 960,
          midi: [40, 47, 52],
        },
      ],
    },
  ],
};

describe("generated event planning", () => {
  const events = scoreEvents(score);
  const timeline: MusicalTimeline = {
    range: { start: 0, end: 1920 },
    position: 0,
    looping: false,
    countInMeasures: 0,
  };
  it.each([30, 120, 240])("converts score ticks to audio seconds at %s BPM", (bpm) => {
    const clock = { time: 20, tick: 0, ticksPerSecond: (bpm * 480) / 60 };
    expect(timeAt(clock, 480)).toBeCloseTo(20 + 60 / bpm);
    expect(timeAt(clock, 240)).toBeCloseTo(20 + 30 / bpm);
    expect(tickAt(clock, timeAt(clock, 720))).toBeCloseTo(720);
  });

  it("keeps rests silent and triggers variable-length chords and repeated columns once", () => {
    const windows = [
      [...generatedAttacks(score, events, timeline, 0, 720, false)],
      [...generatedAttacks(score, events, timeline, 720, 1920, false)],
    ];
    expect(
      windows
        .flat()
        .map((attack) =>
          attack.kind === "note"
            ? [attack.event.id, attack.tick, attack.endTick, attack.event.midi]
            : attack,
        ),
    ).toEqual([
      ["chord", 0, 480, [40, 47, 52]],
      ["eighth", 720, 960, [57]],
      ["repeated chord", 960, 1920, [40, 47, 52]],
    ]);
  });

  it("repeats a half-open selected range at the same phase after many repetitions", () => {
    const loop = { ...timeline, range: { start: 720, end: 1200 }, position: 720, looping: true };
    const from = 720 + 48_000;
    const plan = [...generatedAttacks(score, events, loop, from, from + 480, false)];
    expect(plan.map((attack) => attack.tick)).toEqual([from, from + 240]);
    expect(plan[1]).toMatchObject({ kind: "note", endTick: from + 480 });
    expect(scorePosition(loop, from + 479)).toBe(1199);
    expect(scorePosition(loop, from + 480)).toBe(720);
  });

  it("counts in before the first note and shares the meter grid with the metronome", () => {
    const intro = { ...timeline, countInMeasures: 1 };
    const attacks = [...generatedAttacks(score, events, intro, -1930, 1, true)];
    expect(attacks.filter((attack) => attack.kind === "click")).toEqual([
      { kind: "click", tick: -1920, accented: true },
      { kind: "click", tick: -1440, accented: false },
      { kind: "click", tick: -960, accented: false },
      { kind: "click", tick: -480, accented: false },
      { kind: "click", tick: 0, accented: true },
    ]);
    expect(attacks.find((attack) => attack.kind === "note")?.tick).toBe(0);
    expect(countInBeat(score, intro, -1)).toBe(4);
    expect(countInBeat(score, intro, 0)).toBeNull();
  });
});

class FakeParameter {
  value = 0;
  cancelScheduledValues = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
  setValueAtTime = vi.fn();
  setTargetAtTime = vi.fn();
}
class FakeGain {
  gain = new FakeParameter();
  connect = vi.fn((target: unknown) => target);
  disconnect = vi.fn();
}
class FakeOscillator {
  frequency = new FakeParameter();
  connect = vi.fn((target: unknown) => target);
  disconnect = vi.fn();
  start = vi.fn<(at: number) => void>();
  stop = vi.fn<(at: number) => void>();
}
class FakeAudioContext {
  static latest: FakeAudioContext;
  static suspendOnOpen = false;
  currentTime = 0;
  outputTime = 0;
  state: AudioContextState = FakeAudioContext.suspendOnOpen ? "suspended" : "running";
  destination = {};
  tones: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  finishResume: (() => void) | undefined;
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
  getOutputTimestamp = () => ({ contextTime: this.outputTime, performanceTime: 0 });
  close = vi.fn(async () => {
    this.state = "closed";
  });
  constructor() {
    FakeAudioContext.latest = this;
  }
  resume = () =>
    new Promise<void>((resolve) => {
      this.finishResume = () => {
        this.state = "running";
        resolve();
      };
    });
  createGain() {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }
  createOscillator() {
    const node = new FakeOscillator();
    this.tones.push(node);
    return node;
  }
}

describe("Web Audio transport with a deterministic audio clock", () => {
  let transport: GeneratedMusicalTransport;
  let scheduler: (() => void) | undefined;
  let raf: (() => void) | undefined;
  const clearInterval = vi.fn();
  const cancelAnimationFrame = vi.fn();

  beforeEach(() => {
    scheduler = undefined;
    raf = undefined;
    FakeAudioContext.suspendOnOpen = false;
    vi.stubGlobal("window", {
      AudioContext: FakeAudioContext,
      setInterval: (callback: () => void) => {
        scheduler = callback;
        return 1;
      },
      requestAnimationFrame: (callback: () => void) => {
        raf = callback;
        return 2;
      },
      clearInterval,
      cancelAnimationFrame,
    });
    transport = new GeneratedMusicalTransport(score);
  });

  afterEach(() => {
    transport.dispose();
    stopMusicalPlayback();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function advanceTo(audioTime: number) {
    FakeAudioContext.latest.currentTime = audioTime;
    scheduler?.();
    raf?.();
  }

  it("retimes held strings and queued attacks in place without changing their pitch", async () => {
    await transport.play();
    const audio = FakeAudioContext.latest;
    const [lowE, b, e] = audio.tones;
    expect([lowE, b, e].map((voice) => Math.round(voice.frequency.value))).toEqual([82, 123, 165]);
    expect([lowE, b, e].map((voice) => voice.start.mock.lastCall?.[0])).toEqual([
      0.035, 0.035, 0.035,
    ]);
    advanceTo(0.285);
    expect(transport.getSnapshot().position).toBeCloseTo(240);
    transport.setTempo(60);
    expect(lowE.stop.mock.lastCall?.[0]).toBeCloseTo(0.82);
    expect(audio.tones).toHaveLength(3);

    advanceTo(0.84);
    expect(transport.getSnapshot().activeEventId).toBe("rest");
    expect(audio.tones).toHaveLength(3);
    advanceTo(1.18);
    const queued = audio.tones[3];
    expect(queued.start.mock.lastCall?.[0]).toBeCloseTo(1.285);
    transport.setTempo(120);
    const requeued = audio.tones[4];
    expect(queued.disconnect).toHaveBeenCalledOnce();
    expect(queued.stop.mock.lastCall?.[0]).toBe(1.18);
    expect(requeued.start.mock.lastCall?.[0]).toBeCloseTo(1.2325);
    expect(requeued.frequency.value).toBe(queued.frequency.value);
    expect(lowE.start).toHaveBeenCalledOnce();
  });

  it("keeps the cursor on the clock segment heard before a tempo change", async () => {
    await transport.play();
    const audio = FakeAudioContext.latest;
    // The rendering clock is already past the onset of the rest. The actual output is not.
    audio.outputTime = 0.532;
    advanceTo(0.54);
    expect(transport.getSnapshot().activeEventId).toBe("chord");
    transport.setTempo(60);
    raf?.();
    expect(transport.getSnapshot().activeEventId).toBe("chord");
    audio.outputTime = 0.54;
    raf?.();
    expect(transport.getSnapshot().activeEventId).toBe("rest");
  });

  it("resumes a held chord at the retained tick and seeks to a repeated column", async () => {
    await transport.play();
    advanceTo(0.285);
    transport.pause();
    expect(transport.getSnapshot()).toMatchObject({
      playing: false,
      activeEventId: null,
    });
    expect(transport.getSnapshot().position).toBeCloseTo(240);
    const audio = FakeAudioContext.latest;
    audio.currentTime = 2;
    transport.setTempo(240);
    await transport.play();
    const resumed = audio.tones[3];
    expect(resumed.start.mock.lastCall?.[0]).toBeCloseTo(2.035);
    expect(resumed.stop.mock.lastCall?.[0]).toBeCloseTo(2.195);
    const resumedGain = audio.gains[4];
    expect(resumedGain.gain.exponentialRampToValueAtTime.mock.lastCall?.[0]).toBe(0.034);
    transport.seek(960);
    advanceTo(2.07);
    expect(transport.getSnapshot().activeEventId).toBe("repeated chord");
    transport.setVolume(0);
    expect(audio.gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 2.07, 0.015);
  });

  it("retains a selected loop and its musical position through a live change", async () => {
    transport.setLoop({ start: 720, end: 1200 });
    await transport.play();
    const audio = FakeAudioContext.latest;
    expect(audio.tones[0].start.mock.lastCall?.[0]).toBeCloseTo(0.035);
    advanceTo(0.2);
    expect(transport.getSnapshot().position).toBeCloseTo(878.4);
    transport.setTempo(90);
    expect(audio.tones[0].start).toHaveBeenCalledOnce();
    expect(audio.tones[1].disconnect).toHaveBeenCalledOnce();
    expect(audio.tones[4].start.mock.lastCall?.[0]).toBeCloseTo(0.313333);
    advanceTo(0.64);
    expect(transport.getSnapshot().activeEventId).toBe("repeated chord");
    expect(audio.tones[7].start.mock.lastCall?.[0]).toBeCloseTo(0.646667);
    advanceTo(0.65);
    expect(transport.getSnapshot().position).toBeCloseTo(722.4);
    expect(transport.getSnapshot().activeEventId).toBe("eighth");
  });

  it("shows a count-in before tablature and clears clocks and nodes at the end", async () => {
    transport.setCountIn(1);
    transport.setMetronome(true);
    await transport.play();
    advanceTo(0.065);
    expect(transport.getSnapshot()).toMatchObject({ countInBeat: 1, activeEventId: null });
    advanceTo(1.99);
    advanceTo(2.039);
    expect(transport.getSnapshot()).toMatchObject({ countInBeat: null, activeEventId: "chord" });
    advanceTo(4.08);
    expect(transport.getSnapshot()).toMatchObject({
      playing: false,
      position: 1920,
      activeEventId: null,
    });
    expect(clearInterval).toHaveBeenCalledWith(1);
    expect(cancelAnimationFrame).toHaveBeenCalledWith(2);
  });

  it("does not start a pending gesture when a newer playback owner takes over", async () => {
    FakeAudioContext.suspendOnOpen = true;
    const start = transport.play();
    expect(transport.getSnapshot().starting).toBe(true);
    const next = Symbol("recording player");
    claimMusicalPlayback(next, () => releaseMusicalPlayback(next));
    expect(transport.getSnapshot().starting).toBe(false);
    FakeAudioContext.latest.finishResume?.();
    await start;
    expect(FakeAudioContext.latest.tones).toHaveLength(0);
    expect(ownsMusicalPlayback(next)).toBe(true);
    expect(transport.getSnapshot().playing).toBe(false);
  });
});
