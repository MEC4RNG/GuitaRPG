import { resolveArpeggioSteps } from "@/lib/codex/v2/advanced-arpeggio-builder";
import { ARPEGGIO_SUBDIVISIONS, type ArpeggioSubdivision } from "@/lib/codex/v2/arpeggio-sequencer";
import { ARPEGGIO_CHORDS, type ArpeggioQuality } from "@/lib/codex/v2/expanded-arpeggios";
import {
  CHROMATIC_ROOTS,
  TUNINGS,
  type FretboardRoot,
  type FretboardTuning,
} from "@/lib/codex/v2/fretboard-engine";
import {
  WORKBOOK_DOCUMENT_LIMITS,
  createId,
  parseWorkbookDocument,
  type WorkbookDocumentV1,
} from "./document-v1";

export const MAX_WORKBOOK_ARPEGGIO_STEPS = WORKBOOK_DOCUMENT_LIMITS.tabEventsPerBlock;

export type WorkbookArpeggioPhrase = {
  root: FretboardRoot;
  quality: ArpeggioQuality;
  tuning: FretboardTuning;
  subdivision: ArpeggioSubdivision;
  bpm: number;
  loop: boolean;
  steps: { stringNumber: number; fret: number }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isKeyOf<T extends object>(record: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(record, key);
}

function inRange(value: unknown, low: number, high: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= low && value <= high;
}

export function parseWorkbookArpeggioPhrase(input: unknown): WorkbookArpeggioPhrase {
  if (!isRecord(input)) throw new Error("The arpeggio settings are missing.");
  const { quality, tuning, subdivision, bpm, loop } = input;
  const root = CHROMATIC_ROOTS.find((candidate) => candidate === input.root);
  if (
    !root ||
    !isKeyOf(ARPEGGIO_CHORDS, quality) ||
    !isKeyOf(TUNINGS, tuning) ||
    !isKeyOf(ARPEGGIO_SUBDIVISIONS, subdivision) ||
    !inRange(bpm, 40, 200) ||
    typeof loop !== "boolean"
  ) {
    throw new Error("The arpeggio has invalid chord, tuning, or playback settings.");
  }
  if (!Array.isArray(input.steps) || !inRange(input.steps.length, 1, MAX_WORKBOOK_ARPEGGIO_STEPS)) {
    throw new Error(`A saved arpeggio must contain 1 to ${MAX_WORKBOOK_ARPEGGIO_STEPS} steps.`);
  }
  const steps = Array.from(input.steps, (step: unknown) => {
    if (!isRecord(step) || !inRange(step.stringNumber, 1, 6) || !inRange(step.fret, 0, 24)) {
      throw new Error("The arpeggio contains an invalid string or fret.");
    }
    return { stringNumber: step.stringNumber, fret: step.fret };
  });
  const phrase = { root, quality, tuning, subdivision, bpm, loop, steps };
  resolveArpeggioSteps(phrase);
  return phrase;
}

export function arpeggioWorkbookDocument(phrase: WorkbookArpeggioPhrase): WorkbookDocumentV1 {
  // The V1 parser wraps application extensions losslessly for the existing Workbook RPC and older editors.
  return parseWorkbookDocument({
    type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
    schema_version: 1,
    blocks: [
      {
        id: createId(),
        type: "advanced_arpeggio",
        version: 1,
        phrase: parseWorkbookArpeggioPhrase(phrase),
      },
      { id: createId(), type: "paragraph", version: 1, content: [] },
    ],
  });
}

export function readArpeggioBlock(original: unknown): WorkbookArpeggioPhrase | null {
  if (!isRecord(original) || original.type !== "advanced_arpeggio" || original.version !== 1)
    return null;
  try {
    return parseWorkbookArpeggioPhrase(original.phrase);
  } catch {
    // Preserve unknown or malformed extension payloads with the editor's existing fallback.
    return null;
  }
}

export function readWorkbookArpeggio(document: WorkbookDocumentV1): WorkbookArpeggioPhrase | null {
  for (const block of document.blocks) {
    if (block.type !== "unsupported") continue;
    const phrase = readArpeggioBlock(block.original);
    if (phrase) return phrase;
  }
  return null;
}
