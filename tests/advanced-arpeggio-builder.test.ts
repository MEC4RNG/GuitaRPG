import { describe, expect, it } from "vitest";
import {
  builderReducer,
  buildPhrasePlayback,
  initialBuilderState,
} from "../lib/codex/v2/advanced-arpeggio-builder";
import { arpeggioPositions } from "../lib/codex/v2/expanded-arpeggios";

const positions = arpeggioPositions("C", "major", "standard", [6, 5, 4, 3, 2, 1], 0, 24);

function at(stringNumber: number, fret: number) {
  const position = positions.find((p) => p.stringNumber === stringNumber && p.fret === fret);
  if (!position)
    throw new Error(`Missing C-major position on string ${stringNumber}, fret ${fret}`);
  return position;
}

const ascending = [at(5, 15), at(4, 14), at(3, 12), at(2, 13), at(1, 12), at(1, 15)];
const sweep = [...ascending, ...ascending.slice(0, -1).reverse()];

describe("Advanced Arpeggio Builder", () => {
  it("keeps both fingerings of a unison and toggles only the selected physical position", () => {
    const c = at(5, 15);
    const unison = at(4, 10);
    expect(c.midi).toBe(unison.midi);
    const first = builderReducer(initialBuilderState, { type: "toggle", position: c });
    const both = builderReducer(first, { type: "toggle", position: unison });
    const phrase = builderReducer(both, { type: "append", position: c });
    const one = builderReducer(phrase, { type: "toggle", position: c });
    expect(one.shape).toEqual([unison]);
    expect(one.sequence).toEqual([c]);
    expect(builderReducer(one, { type: "undo" }).shape).toEqual([c, unison]);
    expect(builderReducer(one, { type: "clearSequence" }).shape).toEqual([unison]);
    expect(builderReducer(one, { type: "clearShape" }).sequence).toEqual([c]);
  });

  it("plays the 11-step C-major sweep with its original strings, frets, octaves and turnaround", () => {
    const state = sweep.reduce(
      (draft, position) => builderReducer(draft, { type: "append", position }),
      initialBuilderState,
    );
    const plan = buildPhrasePlayback(state.sequence, "triplet", 80);
    expect(plan.events.map((p) => p.id)).toEqual(sweep.map((p) => p.id));
    expect(plan.events.map((p) => p.note)).toEqual([
      "C4",
      "E4",
      "G4",
      "C5",
      "E5",
      "G5",
      "E5",
      "C5",
      "G4",
      "E4",
      "C4",
    ]);
    expect(plan.events.map((p) => p.midi)).toEqual([60, 64, 67, 72, 76, 79, 76, 72, 67, 64, 60]);
    expect(plan.stepSeconds).toBe(0.25);
    expect(plan.events.at(-1)?.startSeconds).toBe(2.5);
    expect(plan.durationSeconds).toBe(2.75);
  });

  it("edits individual repeated steps, reverses a phrase and undoes a clear", () => {
    const [c, e] = ascending;
    const start = { ...initialBuilderState, sequence: [c, e, c] };
    const duplicate = builderReducer(start, { type: "duplicate", index: 1 });
    expect(duplicate.sequence).toEqual([c, e, e, c]);
    const moved = builderReducer(duplicate, { type: "move", from: 3, to: 1 });
    expect(moved.sequence).toEqual([c, c, e, e]);
    const removed = builderReducer(moved, { type: "remove", index: 1 });
    const reversed = builderReducer(removed, { type: "reverse" });
    expect(reversed.sequence).toEqual([e, e, c]);
    const cleared = builderReducer(reversed, { type: "clearSequence" });
    expect(cleared.sequence).toEqual([]);
    expect(builderReducer(cleared, { type: "undo" })).toEqual(reversed);
    expect(start.sequence).toEqual([c, e, c]);
  });

  it("adds a sample phrase as a single undoable edit", () => {
    const draft = builderReducer(initialBuilderState, { type: "append", position: at(1, 0) });
    const withExample = builderReducer(draft, { type: "appendPhrase", positions: sweep });
    expect(withExample.sequence).toEqual([at(1, 0), ...sweep]);
    expect(builderReducer(withExample, { type: "undo" })).toEqual(draft);
  });

  it("leaves history alone for invalid edits and handles empty and multi-bar phrases", () => {
    expect(builderReducer(initialBuilderState, { type: "move", from: 0, to: 1 })).toBe(
      initialBuilderState,
    );
    expect(buildPhrasePlayback([], "eighth", 120).durationSeconds).toBe(0);
    const long = buildPhrasePlayback([...sweep, ...sweep], "sixteenth", 120);
    expect(long.events).toHaveLength(22);
    expect(long.durationSeconds).toBe(2.75);
    expect(() => buildPhrasePlayback(sweep, "eighth", 0)).toThrow();
  });
});
