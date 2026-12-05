"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PhrasePlayback } from "@/lib/codex/v2/advanced-arpeggio-builder";
import { claimMusicalPlayback, releaseMusicalPlayback } from "@/lib/music/playback-owner";

type AudioRun = {
  context: AudioContext;
  output: GainNode;
  timer?: number;
};

function scheduleTone(run: AudioRun, midi: number, start: number, duration: number) {
  const oscillator = run.context.createOscillator();
  const envelope = run.context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(0.1, start + Math.min(0.015, duration / 2));
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope).connect(run.output);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(start + duration);
  return oscillator;
}

export function useArpeggioBuilderPlayback() {
  const contextRef = useRef<AudioContext | null>(null);
  const currentRun = useRef<AudioRun | null>(null);
  const generation = useRef(0);
  const owner = useRef(Symbol("arpeggio builder"));
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState("");

  const releaseAudio = useCallback(() => {
    generation.current++;
    releaseMusicalPlayback(owner.current);
    const run = currentRun.current;
    if (run) {
      window.clearInterval(run.timer);
      run.output.disconnect();
      currentRun.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    releaseAudio();
    setPlaying(false);
    setActiveStep(null);
    setStatus("");
  }, [releaseAudio]);

  useEffect(
    () => () => {
      releaseAudio();
      const context = contextRef.current;
      contextRef.current = null;
      if (context && context.state !== "closed") void context.close().catch(() => {});
    },
    [releaseAudio],
  );

  async function startAudio(schedule: (run: AudioRun) => void) {
    stop();
    claimMusicalPlayback(owner.current, stop);
    const request = generation.current;
    try {
      const context = contextRef.current ?? new AudioContext();
      contextRef.current = context;
      await context.resume();
      // A newer audition, edit, or unmount may have happened during resume.
      if (request !== generation.current) return;
      if (context.state !== "running") throw new Error("Audio did not start");
      const output = context.createGain();
      output.connect(context.destination);
      const run: AudioRun = { context, output };
      currentRun.current = run;
      schedule(run);
    } catch {
      if (request === generation.current) {
        stop();
        setStatus("Audio is unavailable. You can still build and read the phrase.");
      }
    }
  }

  async function audition(midi: number) {
    await startAudio((run) => {
      const tone = scheduleTone(run, midi, run.context.currentTime + 0.01, 0.32);
      tone.addEventListener("ended", () => {
        if (currentRun.current === run) releaseAudio();
      });
    });
  }

  async function play(plan: PhrasePlayback, loop: boolean) {
    const { events, stepSeconds, durationSeconds } = plan;
    if (!events.length) {
      stop();
      setStatus("Add a note to play the phrase.");
      return;
    }

    await startAudio((run) => {
      const start = run.context.currentTime + 0.05;
      let nextIndex = 0;
      function tick() {
        if (currentRun.current !== run) return;
        const now = run.context.currentTime;
        const elapsed = now - start;
        if (!loop && elapsed >= durationSeconds) {
          stop();
          setStatus("Phrase complete.");
          return;
        }
        if (elapsed >= 0) setActiveStep(Math.floor(elapsed / stepSeconds) % events.length);

        // Timers can be throttled in background tabs. Skip missed attacks when resuming.
        nextIndex = Math.max(nextIndex, Math.ceil((elapsed - 0.02) / stepSeconds));
        while (loop || nextIndex < events.length) {
          const event = events[nextIndex % events.length];
          const cycle = Math.floor(nextIndex / events.length);
          const when = start + cycle * durationSeconds + event.startSeconds;
          if (when > now + 0.13) break;
          scheduleTone(run, event.midi, Math.max(now + 0.002, when), event.durationSeconds);
          nextIndex++;
        }
      }
      run.timer = window.setInterval(tick, 25);
      tick();
      setPlaying(true);
      setStatus(loop ? "Looping phrase." : "Playing phrase.");
    });
  }

  return { activeStep, playing, status, audition, play, stop };
}
