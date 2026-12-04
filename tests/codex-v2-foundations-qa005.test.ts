import { describe, expect, it } from "vitest";
import foundations from "@/domain/codex/v2/draft-foundations-qa005.json";
import { parseCodexV2 } from "@/lib/codex/v2/content";
import { readCodexV2DraftPreview } from "@/lib/codex/v2/preview";
import { PUBLISHED_CODEX_V2_ENTRIES } from "@/lib/codex/v2/catalog";

describe("SU-CODEX-INT-001 foundational draft expansion", () => {
  it("adds exactly four canonical Skills with twelve review-only modules", () => {
    const parsed = parseCodexV2(foundations, true);
    expect(parsed.entries.map((entry) => entry.slug)).toEqual([
      "finger_placement",
      "scalar_sequence_execution",
      "basic_chord_fretting",
      "open_chord_fluency",
    ]);
    expect(parsed.entries.flatMap((entry) => entry.modules)).toHaveLength(12);
    for (const entry of parsed.entries) {
      expect(entry.editorial_status).toBe("DRAFT_REVIEW");
      expect(entry.reference_blocks).toEqual([]);
      expect(entry.modules.map((module) => module.level)).toEqual([
        "foundational",
        "intermediate",
        "advanced",
      ]);
      expect(entry.modules.every((module) => module.editorial_status === "DRAFT_REVIEW")).toBe(
        true,
      );
      expect(entry.relationships.every((edge) => edge.review_status === "PROPOSED")).toBe(true);
      for (const lesson of entry.modules) {
        expect(lesson.exercises).toHaveLength(1);
        expect(lesson.exercises[0].id).toBe(lesson.id + ".ex");
        expect(lesson.exercises[0].records_progress).toBe(false);
      }
    }
    const combined = readCodexV2DraftPreview();
    expect(combined.entries).toHaveLength(13);
    expect(combined.entries.flatMap((entry) => entry.modules)).toHaveLength(126);
    expect(combined.entries.slice(-4)).toEqual(parsed.entries);
    expect(PUBLISHED_CODEX_V2_ENTRIES).toHaveLength(0);
    expect(() => parseCodexV2(foundations)).toThrow(/not published/);
  });

  it("preserves the corrected foundational instruction boundaries", () => {
    const modules = parseCodexV2(foundations, true).entries.flatMap((entry) => entry.modules);
    const text = (id: string) => modules.find((module) => module.id === id)!.steps.join(" ");
    expect(text("su.gf01.i1")).toContain("movement transfer, not a same-pitch comparison");
    expect(text("su.gf02.i1")).toContain("the & of 2 rest");
    expect(text("su.gf04.f1")).toContain("15 opportunities");
    expect(text("su.gf04.f1")).toContain("exclude t=60");
    expect(text("su.gf04.f1")).toContain("unpaced clean");
  });

  it("rejects unsupported reference and progress-writing changes", () => {
    const unsafe = structuredClone(foundations);
    unsafe.entries[0].reference_blocks = [
      { id: "invalid", kind: "SCALE_DEGREES", location: "overview" },
    ] as never[];
    expect(() => parseCodexV2(unsafe, true)).toThrow(/unsupported reference block/);
    const scoring = structuredClone(foundations);
    scoring.entries[0].modules[0].exercises[0].records_progress = true;
    expect(() => parseCodexV2(scoring, true)).toThrow(/cannot record progress/);
  });
});
