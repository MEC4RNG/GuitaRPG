import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuestJourneyFooter } from "@/components/quest-journey-footer";
import {
  journeyStageContent,
  journeyStatusLabel,
  questConstraintText,
} from "@/lib/quest/journey-presentation";
import { parseQuest } from "@/lib/quest/runtime";

const root = process.cwd();
const surface = readFileSync(join(root, "components/quest-journey-surface.tsx"), "utf8");
const generate = readFileSync(join(root, "components/generate-quest-surface.tsx"), "utf8");
const training = readFileSync(join(root, "components/training-surface.tsx"), "utf8");
const fixture = JSON.parse(
  readFileSync(join(root, "domain/quest/phase0-quest-fixtures.json"), "utf8"),
)[0];

describe("UX-006 Quest Journey presentation", () => {
  it("uses human lifecycle and revisitable MEC stage language", () => {
    expect(journeyStatusLabel).toEqual({
      SAVED: "Saved",
      ACTIVE: "In progress",
      CONCLUDED: "Concluded",
      ABANDONED: "Stopped",
      ARCHIVED: "Archived",
    });
    expect(journeyStageContent).toEqual({
      MAP: { label: "Map", verb: "Understand" },
      EXPLORE: { label: "Explore", verb: "Play / Investigate" },
      CRAFT: { label: "Craft", verb: "Create" },
    });
    expect(surface).toContain("aria-pressed={current}");
    expect(surface).not.toMatch(/\d+%|of 3 complete|stage locked/i);
  });

  it("corrects time semantics wherever the Quest duration is presented", () => {
    expect(surface).toContain("Suggested Session");
    expect(surface).toContain("This Quest can span multiple practice Sessions.");
    expect(generate).toContain("Suggested Session");
    expect(training).toContain("Suggested Session");
    expect(generate).not.toContain("Estimated Time");
    expect(training).not.toContain("Estimated Time");
  });

  it("keeps Start Quest, practice, and lifecycle actions semantically distinct", () => {
    expect(generate).toContain('persist("START")');
    expect(generate).not.toContain("startGeneratedQuestPractice");
    expect(generate).not.toContain("Start Practice");
    expect(surface).toContain('lifecycle("START")');
    expect(surface).toContain("startJourneyPractice");
    expect(surface).toContain("onLifecycle={(action) => void lifecycle(action)}");
    for (const [status, actions] of [
      ["SAVED", ["Stop", "Archive"]],
      ["ACTIVE", ["Conclude", "Stop", "Archive"]],
      ["ABANDONED", ["Reopen", "Archive"]],
      ["CONCLUDED", ["Reopen", "Archive"]],
      ["ARCHIVED", ["Restore"]],
    ] as const) {
      const markup = renderToStaticMarkup(
        createElement(QuestJourneyFooter, {
          stage: "MAP",
          status,
          guided: false,
          disabled: false,
          onStage: () => {},
          onLifecycle: () => {},
        }),
      );
      expect(markup.match(/>(Conclude|Stop|Reopen|Archive|Restore) Quest</g)).toEqual(
        actions.map((action) => `>${action} Quest<`),
      );
    }
  });

  it("uses canonical DORIAN_CROSSROADS ingredients and human constraints", () => {
    const quest = parseQuest(fixture);
    expect(quest.execution.primary_skill.name).toBe("Hybrid Picking");
    expect(quest.execution.secondary_skills.map((skill) => skill.name)).toEqual([
      "Scale Mapping",
      "Syncopation Control",
    ]);
    expect(quest.execution.estimated_minutes).toBe(10);
    expect(quest.difficulty_profile.declared_overall_demand).toBe("III");
    expect(questConstraintText(quest).join(" ")).toMatch(/90/);
  });

  it("keeps Craft invitational and embeds truthful optional Workbook persistence", () => {
    const workbook = readFileSync("components/workbook-persistence-surface.tsx", "utf8");
    expect(workbook).toContain("Create something using what you discovered");
    expect(workbook).toContain("Editing never starts a Session or claims progress");
    expect(workbook).toContain("Open in Full Workbook Editor");
    expect(surface).toContain("embeddedCraft");
    expect(surface).not.toMatch(/Submit creation|Mark Craft complete|Artifact saved|upload/i);
  });

  it("uses slim in-card Quest overview instead of metadata cards", () => {
    const styles = readFileSync(join(root, "app/globals.css"), "utf8");
    expect(surface).toContain('className="journey-header__status-strip"');
    expect(surface).toContain('aria-label={guided ? "Objective overview" : "Quest overview"}');
    expect(surface).toContain('className="journey-header__intro"');
    expect(surface).not.toContain('className="journey-header__meta"');
    expect(styles).toContain(".journey-header__status-strip {");
    expect(styles).toContain(".journey-header__stat dt {");
    expect(styles).toContain('.journey-header__stat--status[data-lifecycle="SAVED"]');
    expect(styles).not.toContain(".journey-header__meta");
    const strip = surface.indexOf('className="journey-header__status-strip"');
    const intro = surface.indexOf('className="journey-header__intro"');
    const topics = surface.indexOf('className="journey-header__topics"');
    expect(strip).toBeGreaterThan(0);
    expect(intro).toBeGreaterThan(strip);
    expect(topics).toBeGreaterThan(intro);
  });

  it("uses selectable snapshot topics and consolidated Map detail", () => {
    expect(surface).toContain('aria-label="Quest challenge items"');
    expect(surface).toContain("aria-pressed={selectedTopic?.key === topic.key}");
    expect(surface).toContain('className="map-topic__summary"');
    expect(surface).toContain("selectedTopic.codex.definition");
    expect(surface).not.toContain("<h3>What it is</h3>");
    expect(surface).not.toContain("<h3>Within this Quest</h3>");
    expect(surface).toContain("How to explore");
    expect(surface).toContain("Create Workbook and open Explore");
    expect(surface).toContain('role="tablist"');
    expect(surface).toContain("Open {selectedTopic.name} in Explore");
    expect(surface).toContain("exploreSelectedTopic");
    expect(surface).toContain("Quest requirements");
    expect(surface).not.toContain("Map the territory");
    expect(surface).not.toContain("Explore it on the instrument");
    expect(surface).not.toContain("Working boundaries");
    expect(surface).not.toContain("Practice activity");
  });
});
