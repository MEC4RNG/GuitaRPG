import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createRecordingTransport,
  type RecordingAlignment,
} from "@/components/use-recording-transport";
import { claimMusicalPlayback, stopMusicalPlayback } from "@/lib/music/playback-owner";

class TestMedia extends EventTarget {
  paused = true;
  ended = false;
  seeking = false;
  currentTime = 0;
  duration = 6;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  preservesPitch: boolean | undefined = true;
  volume = 1;
  failPlay = false;

  async play() {
    if (this.failPlay) throw new Error("Media unavailable");
    this.paused = false;
    this.ended = false;
    this.dispatchEvent(new Event("play"));
    this.dispatchEvent(new Event("playing"));
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
}

const alignment: RecordingAlignment = {
  bounds: { start: 0, end: 6 },
  verifiedBpm: 60,
  cues: [
    { eventId: "first", start: 0.75, end: 1.5 },
    { eventId: "second", start: 2, end: 3.5 },
    { eventId: "first", start: 4, end: 5 },
    { eventId: "third", start: 5, end: 6 },
  ],
};

let frames: Map<number, () => void>;
let visibility: EventTarget & { hidden: boolean };
let disposals: (() => void)[];

function attach(media = new TestMedia(), cues?: RecordingAlignment) {
  const update = vi.fn<Parameters<typeof createRecordingTransport>[2]>();
  const controls = createRecordingTransport(media as unknown as HTMLAudioElement, cues, update);
  disposals.push(controls.dispose);
  const state = () => update.mock.lastCall?.[0];
  return { media, controls, state, update };
}

function sample(time: number, media: TestMedia) {
  media.currentTime = time;
  const scheduled = [...frames.values()];
  frames.clear();
  for (const frame of scheduled) frame();
}

beforeEach(() => {
  visibility = Object.assign(new EventTarget(), { hidden: false });
  frames = new Map();
  disposals = [];
  let frameId = 0;
  vi.stubGlobal("document", visibility);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});

afterEach(() => {
  for (const dispose of disposals) dispose();
  stopMusicalPlayback();
  vi.unstubAllGlobals();
});

describe("recording transport", () => {
  it("uses the media clock for verified cues, silence, gaps, and repeat occurrences", async () => {
    const { media, controls, state } = attach(new TestMedia(), alignment);
    expect(state()).toMatchObject({ alignmentAvailable: true, effectiveBpm: 60 });
    await controls.play();
    expect(state()).toMatchObject({ playing: true, activeEventId: null });
    sample(0.75, media);
    expect(state()?.activeEventId).toBe("first");
    sample(1.5, media);
    expect(state()?.activeEventId).toBeNull();
    sample(3, media);
    expect(state()?.activeEventId).toBe("second");
    sample(4.5, media);
    expect(state()?.activeEventId).toBe("first");
  });

  it("applies pitch-preserving rate changes and keeps media position across pause and resume", async () => {
    const media = new TestMedia();
    media.preservesPitch = false;
    const { controls, state } = attach(media, alignment);
    controls.setRate(0.25);
    expect(state()).toMatchObject({ rate: 0.5, effectiveBpm: 30 });
    expect(media.preservesPitch).toBe(true);
    await controls.play();
    sample(2.5, media);
    controls.setRate(2);
    expect(state()).toMatchObject({ rate: 1.5, effectiveBpm: 90, activeEventId: "second" });
    expect(media.currentTime).toBe(2.5);
    controls.pause();
    expect(state()).toMatchObject({ playing: false, activeEventId: null });
    controls.setRate(1.2);
    await controls.play();
    expect(state()).toMatchObject({ rate: 1.2, effectiveBpm: 72, activeEventId: "second" });
    expect(media.currentTime).toBe(2.5);
  });

  it("seeks to the repeated event in a selected loop and retains the loop at another rate", async () => {
    const { media, controls, state } = attach(new TestMedia(), alignment);
    controls.setLoop({ start: 4, end: 5.5 });
    controls.seekToEvent("first");
    expect(media.currentTime).toBe(4);
    await controls.play();
    controls.seekToEvent("third");
    expect(media.currentTime).toBe(5);
    controls.seekToEvent("second");
    expect(media.currentTime).toBe(5);
    expect(state()?.status).toContain("within the loop");
    controls.setRate(0.75);
    sample(5.5, media);
    expect(media.currentTime).toBe(4);
    expect(state()).toMatchObject({ rate: 0.75, activeEventId: "first" });
    await controls.restart();
    expect(media.currentTime).toBe(4);
    controls.setLoop(null);
    await controls.restart();
    expect(media.currentTime).toBe(0);
  });

  it("restarts a selected range reaching the actual end of the recording", async () => {
    const { media, controls, state } = attach(new TestMedia(), alignment);
    controls.setLoop({ start: 5, end: 6 });
    await controls.play();
    media.currentTime = 6;
    media.ended = true;
    media.pause();
    media.dispatchEvent(new Event("ended"));
    expect(media.currentTime).toBe(5);
    expect(state()).toMatchObject({ playing: true, activeEventId: "third" });
  });

  it("retains adjustable playback speed with static tab if source timing cannot be verified", async () => {
    const media = new TestMedia();
    media.duration = 5;
    const { controls, state } = attach(media, alignment);
    controls.setRate(1.25);
    await controls.play();
    sample(2.5, media);
    expect(state()).toMatchObject({
      rate: 1.25,
      alignmentAvailable: false,
      effectiveBpm: null,
      activeEventId: null,
    });
    controls.setLoop({ start: 1, end: 3 });
    controls.seekToEvent("second");
    expect(media.currentTime).toBe(2.5);
    sample(3.25, media);
    expect(media.currentTime).toBe(3.25);
  });

  it("reports unsupported pitch and volume controls without inventing a setting", () => {
    const media = new TestMedia();
    media.preservesPitch = undefined;
    Object.defineProperty(media, "volume", { get: () => 1, set() {} });
    const { controls, state } = attach(media);
    controls.setRate(0.5);
    controls.setVolume(0.25);
    expect(state()).toMatchObject({
      canAdjustRate: false,
      canAdjustVolume: false,
      rate: 1,
      volume: 1,
    });
  });

  it("pauses native playback for a new owner, tab hiding, and detach", async () => {
    const one = attach(new TestMedia(), alignment);
    const two = attach(new TestMedia(), alignment);
    one.controls.setVolume(0.3);
    expect(one.state()?.volume).toBe(0.3);
    await one.media.play();
    await two.media.play();
    expect(one.media.paused).toBe(true);
    expect(two.state()?.playing).toBe(true);
    claimMusicalPlayback(Symbol("generated playback"), vi.fn());
    expect(two.media.paused).toBe(true);
    await one.controls.play();
    visibility.hidden = true;
    visibility.dispatchEvent(new Event("visibilitychange"));
    expect(one.media.paused).toBe(true);
    expect(frames.size).toBe(0);

    visibility.hidden = false;
    await one.controls.play();
    one.controls.dispose();
    const observed = one.update.mock.calls.length;
    one.media.dispatchEvent(new Event("playing"));
    expect(one.media.paused).toBe(true);
    expect(frames.size).toBe(0);
    expect(one.update.mock.calls.length).toBe(observed);
  });

  it("reports media play failure and leaves the transport paused", async () => {
    const media = new TestMedia();
    media.failPlay = true;
    const { controls, state } = attach(media);
    await controls.play();
    expect(state()).toMatchObject({
      playing: false,
      status: expect.stringContaining("could not play"),
    });
    expect(frames.size).toBe(0);
  });
});
