import { firstMelodyRecording } from "@/lib/workbook/reference-recording";

import styles from "./workbook-recording.module.css";

export function WorkbookRecording() {
  return (
    <figure className={styles.recording}>
      <figcaption>{firstMelodyRecording.title}</figcaption>
      <audio
        controls
        preload="metadata"
        src={firstMelodyRecording.src}
        aria-label={firstMelodyRecording.label}
      />
    </figure>
  );
}
