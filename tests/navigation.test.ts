import { describe, expect, it } from "vitest";

import {
  ALL_NAVIGATION_ITEMS,
  desktopNavigationLayout,
  MOBILE_NAVIGATION_ITEMS,
  NAVIGATION_GROUPS,
  getNavigationItem,
  findActiveNavigationItem,
  studioNavigationGroups,
  getSurfaceForPath,
  isRouteActive,
} from "@/lib/navigation";

describe("UX-002 application navigation", () => {
  it("assigns the desktop rail to collections and header navigation to working pages", () => {
    for (const path of ["/", "/quests", "/codex", "/skills", "/history"]) {
      expect(desktopNavigationLayout(path)).toBe("browse");
    }
    for (const path of [
      "/quest/id",
      "/codex/skills/triad",
      "/learn/paths",
      "/learn/paths/first-notes",
      "/learn/first-notes",
      "/workshop",
      "/workbooks/frere-jacques/listen",
      "/session/id",
    ]) {
      expect(desktopNavigationLayout(path)).toBe("focus");
    }
    expect(desktopNavigationLayout("/workbooks")).toBe("workbooks");
  });

  it("implements the approved desktop information architecture", () => {
    expect(NAVIGATION_GROUPS.map((group) => group.label)).toEqual([
      "Play",
      "Development",
      "Learn",
      "System",
    ]);

    expect(
      NAVIGATION_GROUPS.find((group) => group.label === "Play")?.items.map((item) => item.label),
    ).toEqual(["Home", "Generate", "Quests", "Training"]);
    expect(
      NAVIGATION_GROUPS.find((group) => group.label === "Development")?.items.map(
        (item) => item.label,
      ),
    ).toEqual(["Character", "Skills", "History"]);
    expect(
      NAVIGATION_GROUPS.find((group) => group.label === "Learn")?.items.map((item) => item.label),
    ).toEqual(["Codex"]);
    expect(
      NAVIGATION_GROUPS.find((group) => group.label === "System")?.items.map((item) => item.label),
    ).toEqual(["Profile"]);
    expect(NAVIGATION_GROUPS.flatMap((group) => group.items)).not.toContainEqual(
      expect.objectContaining({ label: "Settings" }),
    );
    expect(ALL_NAVIGATION_ITEMS).not.toContainEqual(expect.objectContaining({ href: "/settings" }));
  });

  it("implements the approved five-item mobile navigation with Codex access", () => {
    expect(MOBILE_NAVIGATION_ITEMS.map((item) => item.label)).toEqual([
      "Home",
      "Generate",
      "Skills",
      "Codex",
      "Profile",
    ]);
    expect(MOBILE_NAVIGATION_ITEMS).toHaveLength(5);
    expect(MOBILE_NAVIGATION_ITEMS.find((item) => item.label === "Codex")?.href).toBe("/codex");
    expect(MOBILE_NAVIGATION_ITEMS.find((item) => item.label === "Generate")?.primaryAction).toBe(
      true,
    );
  });

  it("assigns the correct design surface to product routes", () => {
    expect(getSurfaceForPath("/")).toBe("hud");
    expect(getSurfaceForPath("/generate")).toBe("hud");
    expect(getSurfaceForPath("/training")).toBe("hud");
    expect(getSurfaceForPath("/quests")).toBe("hud");
    expect(getSurfaceForPath("/quest/0247")).toBe("hud");
    expect(getSurfaceForPath("/character")).toBe("lab");
    expect(getSurfaceForPath("/skills")).toBe("lab");
    expect(getSurfaceForPath("/history")).toBe("lab");
    expect(getSurfaceForPath("/history/attempt-1")).toBe("lab");
    expect(getSurfaceForPath("/codex")).toBe("codex");
    expect(getSurfaceForPath("/profile")).toBe("hud");
  });

  it("keeps nested routes active under their owning navigation item", () => {
    expect(isRouteActive("/skills/alternate-picking", "/skills")).toBe(true);
    expect(isRouteActive("/quest/0247", "/")).toBe(false);
    expect(getNavigationItem("/quest/0247").label).toBe("Quests");
    expect(getNavigationItem("/codex/dorian").label).toBe("Codex");
    expect(getNavigationItem("/history/attempt-1").label).toBe("History");
  });

  it("uses unique route destinations", () => {
    const hrefs = ALL_NAVIGATION_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("learning-first preview navigation", () => {
  it("puts Home first and groups available activities by purpose", () => {
    const groups = studioNavigationGroups("/", true);
    expect(groups.map(({ label, items }) => [label, items.map((item) => item.label)])).toEqual([
      [null, ["Home"]],
      [
        "Develop",
        ["Learning Paths", "Training", "Skills", "Codex", "Workshop", "Practice History"],
      ],
      ["Play", ["Quest Library", "Quest Generator", "Character"]],
      ["Tools", ["Workbooks", "Arpeggio Builder"]],
      ["Account", ["Profile"]],
    ]);
    const items = groups.flatMap((group) => group.items);
    expect(new Set(items.map((item) => item.href)).size).toBe(items.length);
    expect(
      items.filter((item) => item.mobile).map((item) => item.shortLabel ?? item.label),
    ).toEqual(["Home", "Training", "Codex", "Quests", "Workbooks"]);
    for (const [route, label] of [
      ["/learn/paths", "Learning Paths"],
      ["/quest/0247", "Quest Library"],
      ["/prototype/studio-atlas/home", "Home"],
      ["/prototype/codex-v2/advanced-arpeggio-builder", "Arpeggio Builder"],
      ["/prototype/codex-v2/workbook-activity", "Codex"],
      ["/workbooks", "Workbooks"],
      ["/workshop", "Workshop"],
      ["/history/session", "Practice History"],
    ])
      expect(findActiveNavigationItem(route, items)?.label).toBe(label);
  });
  it("routes Home to the isolated preview and omits the builder if its own gate is closed", () => {
    const items = studioNavigationGroups("/prototype/studio-atlas/home", false).flatMap(
      (group) => group.items,
    );
    expect(items[0].href).toBe("/prototype/studio-atlas/home");
    expect(items.some((item) => item.icon === "arpeggio")).toBe(false);
    expect(findActiveNavigationItem("/learn/first-notes", items)).toBeUndefined();
  });
});
