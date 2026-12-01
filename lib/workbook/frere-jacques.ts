import { tuningSnapshot, type WorkbookBlockV1, type WorkbookDocumentV1 } from "./document-v1";
import { firstMelodyRecordingBlock } from "./reference-recording";
import type { WorkshopStage } from "../workshop/material";

type StarterPage = {
  slug: "listen" | "experiment" | "compose";
  stage: WorkshopStage;
  title: string;
  steps: string[];
  document: WorkbookDocumentV1;
};

function paragraph(id: string, text: string): WorkbookBlockV1 {
  return { id, version: 1, type: "paragraph", content: [{ text }] };
}

export function frereJacquesOpeningTab(): Extract<WorkbookBlockV1, { type: "guitar_tab" }> {
  return {
    id: "frere-jacques-opening-tab",
    type: "guitar_tab",
    version: 1,
    tuning: tuningSnapshot("standard"),
    positions_per_line: 4,
    events: [0, 2, 4, 0].map((fret, ordinal) => ({
      id: `opening-note-${ordinal + 1}`,
      ordinal,
      notes: [
        fret === 0
          ? { string_number: 1, state: "OPEN" }
          : { string_number: 1, state: "FRETTED", fret },
      ],
    })),
  };
}

function page(
  slug: StarterPage["slug"],
  stage: WorkshopStage,
  title: string,
  introduction: string,
  steps: string[],
  examples: WorkbookBlockV1[] = [],
): StarterPage {
  return {
    slug,
    stage,
    title,
    steps,
    document: {
      type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
      schema_version: 1,
      blocks: [
        paragraph(`${slug}-opening`, introduction),
        ...examples,
        ...steps.map((text, index) => paragraph(`${slug}-step-${index + 1}`, text)),
      ],
    },
  };
}

export const starterWorkbook = {
  id: "frere-jacques-00000003",
  title: "Frère Jacques",
  pages: [
    page(
      "listen",
      "map",
      "Hear the opening",
      "Listen to the four-note opening twice. Hum it back before picking up your guitar. The tune begins and ends on the same note. Can you hear the return?",
      [
        "On Map, listen again and follow the four fret numbers on the thinnest string. In standard tuning, 0 is open high E. Play 0, 2, 4, 0, one note per beat.",
        "When you can hum the phrase without the recording, choose Explore. The Workbooks pane keeps these pages together so you can return to the opening whenever you need it.",
      ],
      [firstMelodyRecordingBlock(), frereJacquesOpeningTab()],
    ),
    page(
      "experiment",
      "explore",
      "Try a different ending",
      "Play the opening two ways. End on the open string the first time, then on fret 2 the next time. Which ending sounds like a question?",
      [
        "In Explore, choose “Change the ending.” Set Final note to match the fret you tried. In “What did you notice?” write what you heard, even if it is just a word like “unfinished.”",
        "The distance from the open string to fret 2 is a whole step. Open Codex in the site navigation and look up Interval Recognition to practice hearing that distance. Then return to Workshop and try your ending again.",
        "Choose “Take this idea to Craft” to bring your observation with you. If you lose track of the original tune, choose “Hear the opening” in the Workbooks pane.",
      ],
    ),
    page(
      "compose",
      "craft",
      "Write your answer",
      "Sing a four-beat answer to the tune. Try starting on fret 4 and landing on the open string. Play the original phrase, leave one beat of space, then play your answer.",
      [
        "In Craft, enter the fret you played on each beat. Use Composition notes to write down the detail you want to remember, such as where you paused.",
        "Choose “Save this composition to a workbook” and give the page a name you will recognize. Use Quick Notes for a first sketch, or pick a personal Workbook. Open All Pages to find your saved answer again.",
      ],
    ),
  ],
};

export function starterWorkshopHref(page: StarterPage) {
  return `/workshop?stage=${page.stage}`;
}

export function starterReaderHref(page: StarterPage) {
  return `/workbooks/frere-jacques/${page.slug}`;
}
