import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuidedQuestReference } from "@/components/guided-quest-reference";
import { getGuidedQuestExamples } from "@/lib/learning-paths/examples";

const path = { pathSlug: "triad-navigator", version: 1, onSelectRecording: () => {} };

describe("guided listening and tablature", () => {
  it("pairs the first Quest recording with a numbered tab, a concrete reading example and an optional melody", () => {
    const html = renderToStaticMarkup(
      createElement(GuidedQuestReference, {
        ...path,
        stepSlug: "build-two-triads",
        placement: "map",
      }),
    );
    const header = renderToStaticMarkup(
      createElement(GuidedQuestReference, {
        ...path,
        stepSlug: "build-two-triads",
        placement: "header",
      }),
    );
    const [example, melody] = getGuidedQuestExamples(
      path.pathSlug,
      path.version,
      "build-two-triads",
    );
    expect(header).toContain(`src="${example.recording.src}"`);
    expect(header).toContain('href="#guided-quest-tab"');
    expect(html).toContain('id="guided-quest-tab"');
    expect(html).not.toContain("<audio");
    expect(header).toContain(melody.title);
    expect(header).not.toContain(`src="${melody.recording.src}"`);
    expect(html).toContain('aria-label="Column 1"');
    expect(html).toContain('aria-label="String 1, E4"');
    expect(html).toContain("fret 5 on G3");
    expect(header).toContain("Loop recording");
    expect(html).toContain("How to read this tab");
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
