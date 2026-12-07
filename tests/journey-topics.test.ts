import { describe, expect, it } from "vitest";
import fixtureDocument from "@/domain/quest/phase0-quest-fixtures.json";
import { buildPathQuest, FIRST_NOTES } from "@/lib/learning-paths/catalog";
import { questJourneyTopics, topicWorkbookDocument } from "@/lib/quest/journey-topics";
import { parseQuest } from "@/lib/quest/runtime";
import { parseWorkbookDocument } from "@/lib/workbook/document-v1";

describe("Quest Journey topics", () => {
  const quest = parseQuest(fixtureDocument[0]);

  it("deduplicates snapshot identities while retaining their roles", () => {
    const topics = questJourneyTopics(quest);
    expect(new Set(topics.map((topic) => topic.key)).size).toBe(topics.length);
    expect(topics[0]).toMatchObject({ kind: "SKILL", roles: ["Primary Skill"] });
    expect(topics.some((topic) => topic.kind === "CRITERION")).toBe(true);
  });

  it("seeds a valid authoritative Workbook document from verified context", () => {
    const topic = questJourneyTopics(quest)[0];
    const document = parseWorkbookDocument(topicWorkbookDocument(topic, quest.identity.title));
    expect(document.type).toBe("GUITARPG_WORKBOOK_DOCUMENT_V1");
    expect(JSON.stringify(document)).toContain("My notes / observations");
    expect(JSON.stringify(document)).toContain(topic.name);
  });

  it("shows playable criterion wording while retaining authored Objective checks", () => {
    expect(questJourneyTopics(quest)).toContainEqual(
      expect.objectContaining({
        kind: "CRITERION",
        name: "Specified constraints",
        questDetails: ["Follow all specified constraints"],
      }),
    );
    const step = FIRST_NOTES.steps[0];
    const guided = buildPathQuest(FIRST_NOTES, step, "6b429be7-411e-4a52-a66f-64b91ec1fe39");
    expect(
      questJourneyTopics(guided)
        .filter((topic) => topic.kind === "CRITERION")
        .flatMap((topic) => topic.questDetails),
    ).toEqual(step.criteria.map((criterion) => criterion.label));
  });
});
