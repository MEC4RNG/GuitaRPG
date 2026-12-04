import type { CodexEntry } from "@/lib/codex/catalog-v1";
import type { QuestCodexReference } from "@/lib/quest/codex-references";
import {
  createId,
  emptyTabBlock,
  parseWorkbookDocument,
  type WorkbookBlockV1,
  type WorkbookDocumentV1,
} from "@/lib/workbook/document-v1";
import {
  buildLessonWorkbookDocument,
  type CodexLessonWorkbookSource,
} from "@/lib/workbook/lesson-template";
import { firstMelodyRecordingBlock } from "@/lib/workbook/reference-recording";
import type { WorkbookPageRow } from "@/lib/workbook/repository";

export const workshopStages = ["map", "explore", "craft"] as const;
export type WorkshopStage = (typeof workshopStages)[number];
export type Experiment = { title: string; prompt: string };
export type WorkshopMaterial = {
  key: string;
  kind: "melody" | "codex" | "page";
  title: string;
  description: string;
  sourceLabel: string;
  sourceHref: string;
  instructions: string[];
  experiments: Experiment[];
  codexReference?: QuestCodexReference;
  lesson?: CodexLessonWorkbookSource;
};

export const firstMelody: WorkshopMaterial = {
  key: "first-melody",
  kind: "melody",
  title: "Frère Jacques",
  description:
    "Play the opening phrase on the thinnest string of your guitar. In standard tuning, that string is high E.",
  sourceLabel: "First notes lesson",
  sourceHref: "/learn/first-notes?part=melody",
  instructions: [
    "Pluck the open string, then play frets 2, 4, and open again.",
    "Give each note one beat. Play the phrase twice.",
  ],
  experiments: [
    {
      title: "Change the ending",
      prompt:
        "Play the phrase again. Try stopping on a fretted note. Which ending feels settled to you?",
    },
    {
      title: "Change the rhythm",
      prompt:
        "Hold the third note a little longer. Try the same notes with a pause before the ending.",
    },
  ],
};

export function codexMaterial(
  entry: CodexEntry,
  lesson?: CodexLessonWorkbookSource,
): WorkshopMaterial {
  return {
    key: lesson?.moduleId ?? entry.slug,
    kind: "codex",
    title: lesson?.title ?? entry.name,
    description: lesson?.explanation ?? entry.definition,
    sourceLabel: entry.name,
    sourceHref: entry.href,
    codexReference: {
      kind: entry.kind,
      slug: entry.slug,
      name: entry.name,
      role: "workshop_reference",
      href: entry.href,
    },
    lesson,
    instructions: lesson?.outcomes ?? [entry.definition],
    experiments: lesson?.exercises.length
      ? lesson.exercises.map((e) => ({
          title: e.title,
          prompt: [e.setup, ...e.steps, e.selfCheck].filter(Boolean).join(" "),
        }))
      : [
          {
            title: "Find an example",
            prompt: `Find a phrase where you can hear ${entry.name.toLowerCase()}. Play it slowly and describe what you hear.`,
          },
          {
            title: "Change one detail",
            prompt:
              "Repeat your example. Change a single note, chord, or accent and listen for the difference.",
          },
        ],
  };
}

export function pageMaterial(page: WorkbookPageRow, workbookTitle: string): WorkshopMaterial {
  return {
    key: page.id,
    kind: "page",
    title: page.title,
    description: `Use this Page from ${workbookTitle} as your musical reference.`,
    sourceLabel: workbookTitle,
    sourceHref: `/workbooks?view=pages&page=${page.id}`,
    instructions: ["Pick a passage or idea from this Page to work on."],
    experiments: [
      {
        title: "Play a passage",
        prompt:
          "Choose a short passage from your Page. Play it twice, then listen for one detail you want to keep.",
      },
      {
        title: "Try a variation",
        prompt:
          "Repeat part of the original, then change the rhythm, voicing, or last note. Which version would you use?",
      },
    ],
  };
}

export type WorkshopDraft = {
  experiment: number;
  ending: number;
  observation: string;
  answer: string;
  frets: number[];
};
export const emptyWorkshopDraft = (): WorkshopDraft => ({
  experiment: 0,
  ending: 0,
  observation: "",
  answer: "",
  frets: [0, 2, 4, 0],
});

export function restoreWorkshopDraft(
  raw: string | null,
  material: WorkshopMaterial,
): WorkshopDraft {
  const initial = emptyWorkshopDraft();
  if (!raw) return initial;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return initial;
    const fret = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 24;
    return {
      experiment:
        Number.isInteger(data.experiment) && material.experiments[data.experiment]
          ? data.experiment
          : 0,
      ending: [0, 2, 4].includes(data.ending) ? data.ending : 0,
      observation: typeof data.observation === "string" ? data.observation.slice(0, 2000) : "",
      answer: typeof data.answer === "string" ? data.answer.slice(0, 2000) : "",
      frets:
        Array.isArray(data.frets) && data.frets.length === 4 && data.frets.every(fret)
          ? data.frets
          : initial.frets,
    };
  } catch {
    return initial;
  }
}

const paragraph = (text: string): WorkbookBlockV1 => ({
  id: createId(),
  type: "paragraph",
  version: 1,
  content: [{ text }],
});
const heading = (text: string): WorkbookBlockV1 => ({
  id: createId(),
  type: "heading",
  version: 1,
  level: 2,
  content: [{ text }],
});
function phrase(frets: number[]): WorkbookBlockV1 {
  const tab = emptyTabBlock();
  tab.events = frets.map((fret, ordinal) => ({
    id: createId(),
    ordinal,
    notes: [
      fret ? { string_number: 1, state: "FRETTED", fret } : { string_number: 1, state: "OPEN" },
    ],
  }));
  return tab;
}

export function workshopDocument(
  material: WorkshopMaterial,
  stage: WorkshopStage,
  draft: WorkshopDraft,
): WorkbookDocumentV1 {
  const base = material.lesson
    ? buildLessonWorkbookDocument(material.lesson).blocks
    : [
        heading(material.title),
        paragraph(material.description),
        paragraph(material.sourceHref),
        ...material.instructions.filter((line) => line !== material.description).map(paragraph),
      ];
  if (material.kind === "melody") {
    if (material.key === firstMelody.key) base.push(firstMelodyRecordingBlock());
    base.push(phrase([0, 2, 4, 0]));
  }
  if (stage !== "map") {
    const experiment = material.experiments[draft.experiment] ?? material.experiments[0];
    base.push(heading(experiment.title), paragraph(experiment.prompt));
    if (material.kind === "melody" && draft.experiment === 0)
      base.push(phrase([0, 2, 4, draft.ending]));
    if (draft.observation.trim())
      base.push(heading("What I noticed"), paragraph(draft.observation.trim()));
  }
  if (stage === "craft") {
    base.push(heading("My musical answer"));
    if (material.kind === "melody") base.push(phrase(draft.frets));
    if (draft.answer.trim()) base.push(paragraph(draft.answer.trim()));
    else if (material.kind !== "melody") base.push(paragraph(""));
  }
  return parseWorkbookDocument({
    type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
    schema_version: 1,
    blocks: base,
  });
}
