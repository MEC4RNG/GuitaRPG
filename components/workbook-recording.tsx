"use client";

import { useCallback, useRef } from "react";
import { claimMusicalPlayback, releaseMusicalPlayback } from "@/lib/music/playback-owner";
import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import styles from "./workbook-recording.module.css";

export function WorkbookRecording({
  recording = firstMelodyRecording,
  loop = false,
}: {
  recording?: typeof firstMelodyRecording;
  loop?: boolean;
}) {
  const owner = useRef(Symbol("workbook recording"));
  const pauseOnDetach = useCallback((element: HTMLAudioElement | null) => {
    if (!element) return;
    const token = owner.current;
    function handleVisibility() {
      if (document.hidden) {
        element?.pause();
        releaseMusicalPlayback(token);
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      element.pause();
      releaseMusicalPlayback(token);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);
  return (
    <figure className={styles.recording}>
      <figcaption>{recording.title}</figcaption>
      <audio
        key={recording.src}
        controls
        ref={pauseOnDetach}
        preload="metadata"
        loop={loop}
        onPlay={(event) => {
          const audio = event.currentTarget;
          claimMusicalPlayback(owner.current, () => audio.pause());
        }}
        onPause={() => releaseMusicalPlayback(owner.current)}
        onEnded={() => releaseMusicalPlayback(owner.current)}
        src={recording.src}
        aria-label={recording.label}
      >
        <a href={recording.src}>Open the recording</a>
      </audio>
    </figure>
  );
}
