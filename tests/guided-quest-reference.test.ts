import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuidedQuestReference } from "@/components/guided-quest-reference";
import { getGuidedQuestExamples } from "@/lib/learning-paths/examples";

const path = { pathSlug: "triad-navigator", version: 1, onSelectRecording: () => {} };

describe("guided listening and tablature", () => {
  it("places one Objective recording after the numbered tab and reading guidance", () => {
    const html = renderToStaticMarkup(
      createElement(GuidedQuestReference, {
        ...path,
        stepSlug: "build-two-triads",
        placement: "map",
      }),
    );
    const [example, melody] = getGuidedQuestExamples(
      path.pathSlug,
      path.version,
      "build-two-triads",
    );
    expect(html).toContain(`src="${example.recording.src}"`);
    expect(html).toContain('id="guided-quest-tab"');
    expect(html.match(/<audio/g)).toHaveLength(1);
    expect(html).toContain(melody.title);
    expect(html).not.toContain(`src="${melody.recording.src}"`);
    expect(html).toContain('aria-label="Column 1"');
    expect(html).toContain('aria-label="String 1, E4"');
    expect(html).toContain("fret 5 on G3");
    expect(html).toContain("Loop recording");
    expect(html).toContain("How to read this tab");
    expect(html.indexOf("<audio")).toBeGreaterThan(html.indexOf("How to read this tab"));
  });

  it("reopens the player on the reference selected in another stage", () => {
    const slug = "build-two-triads";
    const [exercise, melody] = getGuidedQuestExamples(path.pathSlug, path.version, slug);
    const html = renderToStaticMarkup(
      createElement(GuidedQuestReference, {
        ...path,
        stepSlug: slug,
        placement: "panel",
        selectedRecordingId: melody.recording.id,
      }),
    );
    expect(html).toContain(`src="${melody.recording.src}"`);
    expect(html).not.toContain(`src="${exercise.recording.src}"`);
    expect(html).not.toContain("autoPlay");
  });

  it("uses the selected exercise in the reference panel", () => {
    const slug = "arrange-four-bars";
    const html = renderToStaticMarkup(
      createElement(GuidedQuestReference, { ...path, stepSlug: slug, placement: "panel" }),
    );
    const [example] = getGuidedQuestExamples(path.pathSlug, path.version, slug);
    expect(html).toContain(example.playingTip);
    expect(html).toContain(`src="${example.recording.src}"`);
    expect(html).not.toContain("Frère Jacques");
    expect(html).not.toContain("Save this example");
  });
});
