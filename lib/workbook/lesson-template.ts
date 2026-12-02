import { canonicalCodexName, type CodexV2Entry, type CodexV2Module } from "@/lib/codex/v2/content";
import {
  createId,
  parseWorkbookDocument,
  type WorkbookBlockV1,
  type WorkbookDocumentV1,
} from "@/lib/workbook/document-v1";

export type CodexLessonWorkbookSource = {
  moduleId: string;
  skillName: string;
  skillKind: "SKILL";
  skillSlug: string;
  revision: string;
  status: "DRAFT_REVIEW" | "PUBLISHED";
  title: string;
  applicationTitle: string;
  level: "foundational" | "intermediate" | "advanced";
  explanation: string;
  outcomes: string[];
  exercises: Array<{
    title: string;
    setup: string;
    steps: string[];
    selfCheck: string;
    suggestedMinutes: number;
  }>;
};

export function lessonSourceFromModule(
  entry: CodexV2Entry,
  module: CodexV2Module,
): CodexLessonWorkbookSource {
  return {
    moduleId: module.id,
    skillName: canonicalCodexName(entry.kind, entry.slug),
    skillKind: "SKILL",
    skillSlug: entry.slug,
    revision: entry.revision,
    status: entry.editorial_status,
    title: module.title,
    applicationTitle:
      entry.applications.find((item) => item.id === module.application_id)?.title ??
      module.application_id,
    level: module.level,
    explanation: module.explanation,
    outcomes: module.outcomes,
    exercises: module.exercises.map((exercise) => ({
      title: exercise.title,
      setup: exercise.setup,
      steps: exercise.steps,
      selfCheck: exercise.self_check,
      suggestedMinutes: exercise.suggested_minutes,
    })),
  };
}

const textBlock = (text: string): WorkbookBlockV1 => ({
  id: createId(),
  version: 1,
  type: "paragraph",
  content: [{ text }],
});
const headingBlock = (text: string, level: 1 | 2 = 2): WorkbookBlockV1 => ({
  id: createId(),
  version: 1,
  type: "heading",
  level,
  content: [{ text }],
});
const listBlock = (items: string[], type: "bullet_list" | "ordered_list"): WorkbookBlockV1 => ({
  id: createId(),
  version: 1,
  type,
  items: items.map((text) => [{ text }]),
});

export function lessonWorkbookSourceMarker(moduleId: string) {
  return `Codex lesson source: ${moduleId}`;
}

function lessonWorkbookDetails(lesson: CodexLessonWorkbookSource) {
  return [
    `Reference: ${lesson.skillName} · ${lesson.applicationTitle} · ${lesson.level}. ${lesson.status === "DRAFT_REVIEW" ? "Preview draft, not an approved published lesson." : "Codex educational reference."}`,
    lessonWorkbookSourceMarker(lesson.moduleId),
    `Codex revision: ${lesson.revision} · /codex/skills/${lesson.skillSlug}`,
  ];
}

/** Only unedited template blocks from a known lesson are eligible to fold. */
export function readGeneratedLessonIntro(
  document: WorkbookDocumentV1,
  sources: readonly CodexLessonWorkbookSource[],
) {
  const [heading, reference, marker, revision, body] = document.blocks;
  if (
    heading?.type !== "heading" ||
    heading.level !== 1 ||
    !body ||
    (body.type !== "paragraph" && body.type !== "heading")
  )
    return null;
  const leading = [heading, reference, marker, revision];
  const text = leading.map((block, index) => {
    if (!block || (block.type !== "paragraph" && !(index === 0 && block.type === "heading")))
      return null;
    if (block.content.some((run) => run.marks?.length)) return null;
    return block.content.map((run) => run.text).join("");
  });
  const source = sources.find((item) => lessonWorkbookSourceMarker(item.moduleId) === text[2]);
  if (
    !source ||
    source.title !== text[0] ||
    !lessonWorkbookDetails(source).every((value, index) => text[index + 1] === value)
  )
    return null;
  return source;
}

/** Private editable starting page. Creates no Quest, Session, Result, or XP evidence. */
export function buildLessonWorkbookDocument(lesson: CodexLessonWorkbookSource): WorkbookDocumentV1 {
  const blocks: WorkbookBlockV1[] = [
    headingBlock(lesson.title, 1),
    ...lessonWorkbookDetails(lesson).map(textBlock),
    textBlock(lesson.explanation),
    headingBlock("What I want to learn"),
    listBlock(lesson.outcomes, "bullet_list"),
  ];
  for (const exercise of lesson.exercises) {
    blocks.push(
      headingBlock(exercise.title),
      textBlock(exercise.setup),
      listBlock(exercise.steps, "ordered_list"),
      textBlock(`Self-check: ${exercise.selfCheck}`),
      textBlock(
        `Suggested exploration: ${exercise.suggestedMinutes} minutes (no progress recorded automatically).`,
      ),
    );
  }
  blocks.push(
    headingBlock("My observations"),
    textBlock(
      "Record what you notice as you practice. Add tablature or chord diagrams using the editor.",
    ),
    textBlock(""),
  );
  return parseWorkbookDocument({
    type: "GUITARPG_WORKBOOK_DOCUMENT_V1",
    schema_version: 1,
    blocks,
  });
}

/** A best-effort convenience link only; not authoritative provenance or a unique constraint. */
export function hasLessonSource(document: WorkbookDocumentV1, moduleId: string): boolean {
  const marker = lessonWorkbookSourceMarker(moduleId);
  return document.blocks.some(
    (block) =>
      block.type === "paragraph" && block.content.some((fragment) => fragment.text === marker),
  );
}
