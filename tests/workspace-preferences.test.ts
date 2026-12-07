import { describe, expect, it } from "vitest";
import {
  defaultWorkspaceView,
  emptyWorkspacePreferences,
  readWorkspacePreferences,
  writeWorkspacePreferences,
} from "@/lib/quest/workspace-preferences";

const pageId = "ee002a51-bb66-487b-8025-0a23a3e87c48";

describe("Journey workspace preferences", () => {
  it("sets independent defaults by stage", () => {
    expect(
      ["MAP", "EXPLORE", "CRAFT"].map((stage) =>
        defaultWorkspaceView(stage as "MAP" | "EXPLORE" | "CRAFT"),
      ),
    ).toEqual(["support", "notes", "reference"]);
  });

  it("round-trips the shared reference and preserves the distinct stage choices", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
    const preferences = {
      version: 1,
      referencePageId: pageId,
      stages: {
        MAP: { view: "reference" },
        EXPLORE: { view: "notes", pageId, mode: "display", panelOpen: false },
        CRAFT: { view: "support", mode: "edit", skillKey: "SKILL:triad_construction" },
      },
    } as const;
    writeWorkspacePreferences(storage, "player-a", "quest-a", preferences);
    expect(readWorkspacePreferences(storage, "player-a", "quest-a")).toEqual(preferences);
    expect(readWorkspacePreferences(storage, "player-a", "quest-b")).toEqual(
      emptyWorkspacePreferences(),
    );
    expect(readWorkspacePreferences(storage, "player-b", "quest-a")).toEqual(
      emptyWorkspacePreferences(),
    );
  });

  it("discards obsolete records and only restores validated navigation fields", () => {
    const read = (value: string) =>
      readWorkspacePreferences({ getItem: () => value }, "player-a", "quest-a");
    expect(read("{")).toEqual(emptyWorkspacePreferences());
    expect(read('{"version":2}')).toEqual(emptyWorkspacePreferences());
    expect(
      read(
        JSON.stringify({
          version: 1,
          referencePageId: "unavailable",
          document: "private text",
          stages: {
            MAP: { view: "notes", mode: "edit" },
            EXPLORE: { view: "notes", mode: "preview", pageId: "invalid", panelOpen: 1 },
            CRAFT: { view: "reference", mode: "display", skillKey: "bad value" },
          },
        }),
      ),
    ).toEqual({
      version: 1,
      referencePageId: null,
      stages: {
        MAP: {},
        EXPLORE: { view: "notes", pageId: null },
        CRAFT: { view: "reference", mode: "display" },
      },
    });
  });

  it("uses in-memory defaults when storage is blocked", () => {
    const storage = {
      getItem() {
        throw new Error("Access denied");
      },
      setItem() {
        throw new Error("Access denied");
      },
    };
    expect(readWorkspacePreferences(storage, "player-a", "quest-a")).toEqual(
      emptyWorkspacePreferences(),
    );
    expect(() =>
      writeWorkspacePreferences(storage, "player-a", "quest-a", emptyWorkspacePreferences()),
    ).not.toThrow();
  });
});
