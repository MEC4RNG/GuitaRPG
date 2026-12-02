"use client";

import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import styles from "./workbook-recording.module.css";

// A player may leave a tab or collapse a reference panel while a clip is looping.
function pauseOnDetach(element: HTMLAudioElement | null) {
  if (element) return () => element.pause();
}

export function WorkbookRecording({
  recording = firstMelodyRecording,
  loop = false,
}: {
  recording?: typeof firstMelodyRecording;
  loop?: boolean;
}) {
  return (
    <figure className={styles.recording}>
      <figcaption>{recording.title}</figcaption>
      <audio
        key={recording.src}
        controls
        ref={pauseOnDetach}
        preload="metadata"
        loop={loop}
        src={recording.src}
        aria-label={recording.label}
      >
        <a href={recording.src}>Open the recording</a>
      </audio>
    </figure>
  );
}
