// Stable recording IDs keep previously saved Workbook pages playable.
function recording(step: string, title: string) {
  return {
    id: `triad-navigator-v1-${step}`,
    title,
    label: `Listen to ${title}`,
    src: `/audio/triad-navigator/${step}.mp3`,
  };
}

export const guidedRecordingByStep = {
  "build-two-triads": recording("build-two-triads", "Hear C major turn into C minor"),
  "find-three-inversions": recording("find-three-inversions", "Three C-major bass notes"),
  "connect-the-shapes": recording("connect-the-shapes", "Two ways from C to A minor"),
  "play-one-four-five": recording("play-one-four-five", "C, F, G and home"),
  "shape-an-accompaniment": recording(
    "shape-an-accompaniment",
    "A picking pattern with a new ending",
  ),
  "arrange-four-bars": recording("arrange-four-bars", "A four-bar chord melody"),
};

export const guidedRecordings = Object.values(guidedRecordingByStep);

// These examples reuse the First Notes lesson audio and remain addressable from saved Workbooks.
export const firstNotesRecordingByPart = {
  open: {
    id: "first-notes-open-string",
    title: "Two open-string plucks",
    label: "Listen to two open high E notes",
    src: "/audio/first-notes/open.mp3",
  },
  fret: {
    id: "first-notes-second-fret",
    title: "Open string and second fret",
    label: "Listen to the open string and second fret in turn",
    src: "/audio/first-notes/fret.mp3",
  },
};
