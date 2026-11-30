import { ARPEGGIO_SUBDIVISIONS, type ArpeggioSubdivision } from "./arpeggio-sequencer";
import { arpeggioPositions, type ArpeggioPosition } from "./expanded-arpeggios";
import type { WorkbookArpeggioPhrase } from "../../workbook/arpeggio-phrase";

type BuilderDraft = {
  shape: readonly ArpeggioPosition[];
  sequence: readonly ArpeggioPosition[];
};

export type BuilderState = BuilderDraft & { history: readonly BuilderDraft[] };
export const initialBuilderState: BuilderState = { shape: [], sequence: [], history: [] };

export function resolveArpeggioSteps(phrase: WorkbookArpeggioPhrase): ArpeggioPosition[] {
  const positions = arpeggioPositions(
    phrase.root,
    phrase.quality,
    phrase.tuning,
    [1, 2, 3, 4, 5, 6],
    0,
    24,
  );
  const byId = new Map(positions.map((position) => [position.id, position]));
  return phrase.steps.map(({ stringNumber, fret }) => {
    const position = byId.get(`s${stringNumber}-f${fret}`);
    if (!position) throw new Error("This string and fret do not match the arpeggio.");
    return position;
  });
}

export type BuilderAction =
  | { type: "toggle" | "append"; position: ArpeggioPosition }
  | { type: "appendPhrase"; positions: readonly ArpeggioPosition[] }
  | { type: "remove" | "duplicate"; index: number }
  | { type: "move"; from: number; to: number }
  | { type: "reverse" | "clearSequence" | "clearShape" | "undo" };

function hasStep(sequence: readonly ArpeggioPosition[], index: number) {
  return Number.isInteger(index) && index >= 0 && index < sequence.length;
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  let { shape, sequence } = state;
  switch (action.type) {
    case "toggle":
      shape = shape.some((p) => p.id === action.position.id)
        ? shape.filter((p) => p.id !== action.position.id)
        : [...shape, action.position];
      break;
    case "append":
      sequence = [...sequence, action.position];
      break;
    case "appendPhrase":
      if (!action.positions.length) return state;
      sequence = [...sequence, ...action.positions];
      break;
    case "duplicate":
      if (!hasStep(sequence, action.index)) return state;
      sequence = [
        ...sequence.slice(0, action.index + 1),
        sequence[action.index],
        ...sequence.slice(action.index + 1),
      ];
      break;
    case "remove":
      if (!hasStep(sequence, action.index)) return state;
      sequence = sequence.filter((_, index) => index !== action.index);
      break;
    case "move": {
      if (!hasStep(sequence, action.from) || !hasStep(sequence, action.to)) return state;
      if (action.from === action.to) return state;
      const moved = [...sequence];
      moved.splice(action.from, 1);
      moved.splice(action.to, 0, sequence[action.from]);
      sequence = moved;
      break;
    }
    case "reverse":
      if (sequence.length < 2) return state;
      sequence = [...sequence].reverse();
      break;
    case "clearSequence":
      if (!sequence.length) return state;
      sequence = [];
      break;
    case "clearShape":
      if (!shape.length) return state;
      shape = [];
      break;
    case "undo": {
      const previous = state.history.at(-1);
      return previous ? { ...previous, history: state.history.slice(0, -1) } : state;
    }
  }
  // Keep recent drafts for undo without retaining every edit in a long practice session.
  const history = [...state.history.slice(-63), { shape: state.shape, sequence: state.sequence }];
  return { shape, sequence, history };
}

export type PhraseEvent = ArpeggioPosition & {
  index: number;
  startSeconds: number;
  durationSeconds: number;
};

export type PhrasePlayback = {
  events: PhraseEvent[];
  stepSeconds: number;
  durationSeconds: number;
};

export function buildPhrasePlayback(
  sequence: readonly ArpeggioPosition[],
  subdivision: ArpeggioSubdivision,
  bpm: number,
): PhrasePlayback {
  if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) throw new Error("Invalid BPM");
  const rhythm = ARPEGGIO_SUBDIVISIONS[subdivision];
  if (!rhythm) throw new Error("Unsupported arpeggio subdivision");
  const stepSeconds = 60 / bpm / rhythm.stepsPerBeat;
  return {
    stepSeconds,
    durationSeconds: sequence.length * stepSeconds,
    events: sequence.map((position, index) => ({
      ...position,
      index,
      startSeconds: index * stepSeconds,
      durationSeconds: stepSeconds * 0.83,
    })),
  };
}
