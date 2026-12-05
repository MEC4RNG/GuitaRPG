"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import {
  claimMusicalPlayback,
  ownsMusicalPlayback,
  releaseMusicalPlayback,
} from "@/lib/music/playback-owner";

export type RecordingBounds = { start: number; end: number };
export type RecordingCue = RecordingBounds & { eventId: string };
export type RecordingAlignment = {
  cues: readonly RecordingCue[];
  bounds: RecordingBounds;
  verifiedBpm?: number;
};

export const MIN_RECORDING_RATE = 0.5;
export const MAX_RECORDING_RATE = 1.5;

type RecordingState = {
  playing: boolean;
  activeEventId: string | null;
  currentTime: number;
  duration: number | null;
  rate: number;
  volume: number;
  effectiveBpm: number | null;
  canAdjustRate: boolean;
  canAdjustVolume: boolean;
  alignmentAvailable: boolean;
  status: string;
};

const initialState: RecordingState = {
  playing: false,
  activeEventId: null,
  currentTime: 0,
  duration: null,
  rate: 1,
  volume: 1,
  effectiveBpm: null,
  canAdjustRate: false,
  canAdjustVolume: false,
  alignmentAvailable: false,
  status: "",
};

function within(time: number, { start, end }: RecordingBounds) {
  return time >= start && time < end;
}

function validBounds({ start, end }: RecordingBounds, duration = Infinity) {
  return (
    Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < end && end <= duration
  );
}

function verifiedAlignment(alignment: RecordingAlignment | undefined, duration: number | null) {
  if (
    !alignment ||
    duration === null ||
    !alignment.cues.length ||
    !validBounds(alignment.bounds, duration)
  )
    return undefined;

  const { cues, bounds } = alignment;
  let lastStart = bounds.start;
  for (const cue of cues) {
    if (!cue.eventId || !validBounds(cue, bounds.end) || cue.start < lastStart) return undefined;
    lastStart = cue.start;
  }
  return alignment;
}

function enablePitchPreservation(audio: HTMLAudioElement) {
  if (typeof audio.preservesPitch !== "boolean") return false;
  try {
    audio.preservesPitch = true;
    return audio.preservesPitch;
  } catch {
    return false;
  }
}

function supportsVolume(audio: HTMLAudioElement) {
  const original = audio.volume;
  const probe = original > 0.5 ? 0.5 : 1;
  try {
    audio.volume = probe;
    const supported = audio.volume === probe;
    audio.volume = original;
    return supported;
  } catch {
    return false;
  }
}

function isSameState(previous: RecordingState, next: RecordingState) {
  return (Object.keys(next) as (keyof RecordingState)[]).every(
    (key) => previous[key] === next[key],
  );
}

/** Bind transport controls to the same element the native audio controls operate. */
export function createRecordingTransport(
  audio: HTMLAudioElement,
  alignment: RecordingAlignment | undefined,
  onChange: (state: RecordingState) => void,
) {
  const owner = Symbol("recording");
  let disposed = false;
  let generation = 0;
  let frame: number | null = null;
  let audible = false;
  let loop: RecordingBounds | null = null;
  let status = "";
  let canAdjustRate = enablePitchPreservation(audio);
  let canAdjustVolume = supportsVolume(audio);
  let latest: RecordingState;
  let duration: number | null = null;
  let verified: RecordingAlignment | undefined;

  function updateMetadata() {
    duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null;
    verified = verifiedAlignment(alignment, duration);
    if (loop && (duration === null || !validBounds(loop, duration))) loop = null;
  }

  function emit() {
    if (disposed) return;
    const playing = !audio.paused && !audio.ended;
    const time = audio.currentTime;
    const originalBpm = verified?.verifiedBpm;
    const next: RecordingState = {
      playing,
      activeEventId:
        (playing &&
          audible &&
          !audio.seeking &&
          verified?.cues.findLast((cue) => within(time, cue))?.eventId) ||
        null,
      // Keep visual cue detection on the raw media clock, and update the displayed clock at 20 Hz.
      currentTime: Math.floor(time * 20) / 20,
      duration,
      rate: audio.playbackRate,
      volume: audio.volume,
      effectiveBpm:
        originalBpm && Number.isFinite(originalBpm) && originalBpm > 0
          ? originalBpm * audio.playbackRate
          : null,
      canAdjustRate,
      canAdjustVolume,
      alignmentAvailable: Boolean(verified),
      status,
    };
    if (!latest || !isSameState(latest, next)) {
      latest = next;
      onChange(next);
    }
  }

  function cancelFrame() {
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
  }

  function pause() {
    generation++;
    audible = false;
    cancelFrame();
    audio.pause();
    releaseMusicalPlayback(owner);
    emit();
  }

  function seek(time: number) {
    try {
      audio.currentTime = time;
      emit();
      return true;
    } catch {
      status = "This recording cannot seek to that position.";
      emit();
      return false;
    }
  }

  function sample() {
    if (disposed) return;
    if (loop && !audio.paused && !audio.seeking && !within(audio.currentTime, loop)) {
      if (!seek(loop.start)) pause();
    }
    emit();
  }

  function tick() {
    frame = null;
    sample();
    if (!audio.paused && !audio.ended && ownsMusicalPlayback(owner)) scheduleFrame();
  }

  function scheduleFrame() {
    if (frame === null) frame = requestAnimationFrame(tick);
  }

  function started() {
    if (disposed || audio.paused) return;
    if (!ownsMusicalPlayback(owner)) claimMusicalPlayback(owner, pause);
    status = "";
    sample();
    if (!audio.paused) scheduleFrame();
  }

  function playing() {
    audible = true;
    started();
  }

  function paused() {
    if (!audio.paused) return;
    audible = false;
    cancelFrame();
    if (!audio.ended || !loop) releaseMusicalPlayback(owner);
    emit();
  }

  function waitForMedia() {
    audible = false;
    emit();
  }

  function metadataChanged() {
    updateMetadata();
    emit();
  }

  function mediaError() {
    status = "The recording could not be loaded.";
    pause();
  }

  function onVisibilityChange() {
    if (document.hidden) pause();
  }

  async function play() {
    if (disposed) return;
    const attempt = ++generation;
    claimMusicalPlayback(owner, pause);
    if (loop && !within(audio.currentTime, loop) && !seek(loop.start)) {
      pause();
      return;
    }
    status = "";
    try {
      const started = audio.play();
      emit();
      await started;
    } catch {
      if (disposed || attempt !== generation || !ownsMusicalPlayback(owner)) return;
      status = "The recording could not play. Try the native audio control.";
      pause();
    }
  }

  function ended() {
    audible = false;
    cancelFrame();
    if (loop && ownsMusicalPlayback(owner) && seek(loop.start)) {
      void play();
      return;
    }
    releaseMusicalPlayback(owner);
    emit();
  }

  async function restart() {
    if (seek(loop?.start ?? 0)) await play();
  }

  function seekToEvent(eventId: string) {
    const cue = verified?.cues.find(
      (entry) => entry.eventId === eventId && (!loop || within(entry.start, loop)),
    );
    if (!cue) {
      if (loop && verified?.cues.some((entry) => entry.eventId === eventId)) {
        status = "Choose a position within the loop or turn the loop off.";
        emit();
      }
      return;
    }
    status = "";
    seek(cue.start);
  }

  function setRate(rate: number) {
    if (!canAdjustRate || !Number.isFinite(rate)) return;
    const next = Math.min(MAX_RECORDING_RATE, Math.max(MIN_RECORDING_RATE, rate));
    try {
      audio.playbackRate = next;
      audio.defaultPlaybackRate = audio.playbackRate;
      status = audio.playbackRate === next ? "" : "This browser did not apply that playback speed.";
    } catch {
      canAdjustRate = false;
      status = "Pitch-preserving speed control is unavailable in this browser.";
    }
    emit();
  }

  function setVolume(volume: number) {
    if (!canAdjustVolume || !Number.isFinite(volume)) return;
    const next = Math.min(1, Math.max(0, volume));
    try {
      audio.volume = next;
      canAdjustVolume = audio.volume === next;
    } catch {
      canAdjustVolume = false;
    }
    if (!canAdjustVolume) status = "Use your device’s volume controls.";
    emit();
  }

  function setLoop(range: RecordingBounds | null) {
    if (
      range &&
      (!verified || range.start < verified.bounds.start || !validBounds(range, verified.bounds.end))
    )
      return;
    loop = range;
    status = "";
    if (loop && !within(audio.currentTime, loop)) seek(loop.start);
    emit();
  }

  const listeners = {
    play: started,
    playing,
    pause: paused,
    waiting: waitForMedia,
    timeupdate: sample,
    seeking: emit,
    seeked: sample,
    ended,
    error: mediaError,
    loadedmetadata: metadataChanged,
    durationchange: metadataChanged,
    ratechange: emit,
    volumechange: emit,
  };
  for (const [event, listener] of Object.entries(listeners))
    audio.addEventListener(event, listener);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", pause);
  updateMetadata();
  emit();

  function dispose() {
    disposed = true;
    for (const [event, listener] of Object.entries(listeners))
      audio.removeEventListener(event, listener);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", pause);
    pause();
  }

  return { play, pause, restart, seekToEvent, setRate, setVolume, setLoop, dispose };
}

export function useRecordingTransport(alignment?: RecordingAlignment) {
  const active = useRef<ReturnType<typeof createRecordingTransport> | null>(null);
  const [state, setState] = useState(initialState);
  const audioRef = useCallback(
    (element: HTMLAudioElement | null) => {
      if (!element) return;
      const transport = createRecordingTransport(element, alignment, setState);
      active.current = transport;
      return () => {
        if (active.current === transport) active.current = null;
        transport.dispose();
      };
    },
    [alignment],
  );
  const controls = useMemo(
    () => ({
      async play() {
        await active.current?.play();
      },
      pause: () => active.current?.pause(),
      async restart() {
        await active.current?.restart();
      },
      seekToEvent: (eventId: string) => active.current?.seekToEvent(eventId),
      setRate: (rate: number) => active.current?.setRate(rate),
      setVolume: (volume: number) => active.current?.setVolume(volume),
      setLoop: (range: RecordingBounds | null) => active.current?.setLoop(range),
    }),
    [],
  );
  return { state, controls, audioRef };
}
