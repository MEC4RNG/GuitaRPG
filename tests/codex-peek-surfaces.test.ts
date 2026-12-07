import fs from "node:fs";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CodexReferenceLink } from "@/components/quest-codex-reference";

const read = (path: string) => fs.readFileSync(path, "utf8");

describe("CODEX-002 surface contract", () => {
  it("uses one app-shell provider and preserves unresolved references as plain text", () => {
    const shell = read("components/app-shell.tsx");
    const reference = read("components/quest-codex-reference.tsx");

    expect(shell).toContain("<CodexPeekProvider>");
    expect(shell.indexOf("<div className={`app-shell")).toBeLessThan(
      shell.indexOf("<CodexPeekProvider>"),
    );
    expect(reference).toContain("<button");
    expect(reference).toContain("peek.togglePeek(reference, event.currentTarget)");
    const skill = {
      kind: "SKILL" as const,
      slug: "finger_placement",
      name: "Finger Placement",
      role: "Primary Skill",
    };
    expect(
      renderToStaticMarkup(
        createElement(CodexReferenceLink, { reference: { ...skill, href: null } }),
      ),
    ).toBe("Finger Placement");
    expect(
      renderToStaticMarkup(
        createElement(CodexReferenceLink, {
          reference: { ...skill, href: "/codex/skills/finger_placement" },
        }),
      ),
    ).toBe('<a class="inline-link" href="/codex/skills/finger_placement">Finger Placement</a>');
  });

  it("keeps the inspector inside shell token scope with an opaque Codex surface", () => {
    const styles = read("app/globals.css");
    const peekRule = styles.match(/\.codex-peek \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(peekRule).toContain("--surface-panel: var(--codex-surface)");
    expect(peekRule).toContain("background-color: var(--codex-surface)");
    expect(peekRule).toContain("border-left: 2px solid var(--codex-gold)");
    expect(peekRule).not.toContain("background: var(--surface-panel)");
  });

  it("implements bounded responsive focus and navigation behavior", () => {
    const peek = read("components/codex-peek.tsx");
    const navigation = read("components/use-contextual-reference.ts");

    expect(peek).toContain('role="dialog"');
    expect(peek).toContain("aria-modal={modal || undefined}");
    expect(peek).toContain('event.key === "Escape"');
    expect(peek).toContain('setAttribute("inert", "")');
    expect(navigation).toContain("focus({ preventScroll: true })");
    expect(navigation).toContain('addEventListener("popstate", onPop)');
    expect(navigation).toContain("{ ...window.history.state, [historyKey]: id }");
    expect(peek).toContain("navigateFull(fullHref)");
    expect(peek).not.toContain('target="_blank"');
  });

  it("exposes references throughout Map, Explore, and Craft without persistence code", () => {
    const journey = read("components/quest-journey-surface.tsx");
    const peekRuntime = read("lib/codex/peek-v1.ts");

    expect(journey.match(/CodexReferenceLink/g)?.length).toBeGreaterThanOrEqual(4);
    expect(journey.match(/CodexReferenceList/g)?.length).toBeGreaterThanOrEqual(4);
    expect(`${read("components/codex-peek.tsx")}\n${peekRuntime}`).not.toMatch(
      /supabase|\.rpc\(|\.insert\(|\.update\(/i,
    );
  });
});
