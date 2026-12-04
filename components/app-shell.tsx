"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { GET_READY_HREF } from "@/lib/learning-paths/get-ready";

import {
  desktopNavigationLayout,
  findActiveNavigationItem,
  getNavigationItem,
  NAVIGATION_GROUPS,
  studioNavigationGroups,
} from "@/lib/navigation";

import { MobileNav } from "./mobile-nav";
import { MobileNavigationMenu } from "./mobile-navigation-menu";
import { Sidebar } from "./sidebar";
import { AtlasCompass } from "./studio-atlas-primitives";
import { CodexPeekProvider } from "./codex-peek";
import { LearningObjectiveLocationContext } from "./learning-objective-location";

type AppShellProps = {
  children: ReactNode;
  atlasAvailable?: boolean;
  atlasDefault?: boolean;
  arpeggioBuilder?: boolean;
};

export function AppShell({
  children,
  atlasAvailable = false,
  atlasDefault = false,
  arpeggioBuilder = false,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [objectiveLocation, setObjectiveLocation] = useState<string | null>(null);
  const pathname = usePathname();
  const workbookRoute = pathname === "/workbooks" || pathname.startsWith("/workbooks/");
  const firstNotes = pathname === "/learn/first-notes";
  const readyToPlay = pathname === GET_READY_HREF;
  const questJourney = pathname.startsWith("/quest/");
  const objectiveEntry = /^\/learn\/paths\/[^/]+\/objectives\/[^/]+$/.test(pathname);
  const learningObjective = objectiveEntry || pathname === objectiveLocation;
  const atlas =
    atlasAvailable &&
    (atlasDefault ||
      pathname === "/prototype/studio-atlas/home" ||
      firstNotes ||
      readyToPlay ||
      pathname === "/learn/paths" ||
      pathname.startsWith("/learn/paths/") ||
      pathname === "/workshop" ||
      questJourney ||
      workbookRoute);
  const atlasHome = atlasDefault ? "/" : "/prototype/studio-atlas/home";
  const groups = atlas ? studioNavigationGroups(atlasHome, arpeggioBuilder) : NAVIGATION_GROUPS;
  const items = groups.flatMap((group) => group.items);
  const routeItem = findActiveNavigationItem(pathname, items);
  const active = learningObjective ? items.find((item) => item.href === "/learn/paths") : routeItem;
  const current = routeItem ?? getNavigationItem(pathname);
  const surface = current.surface;
  const groupLabel =
    firstNotes || readyToPlay || learningObjective
      ? "Develop"
      : groups.find((group) => active && group.items.includes(active))?.label;
  const workspaceTitle = workbookRoute
    ? atlas
      ? "Workbooks"
      : "Sound Uncharted · Workbooks"
    : firstNotes
      ? "First notes"
      : readyToPlay
        ? "Get Ready to Play"
        : learningObjective
          ? "Learning Objective"
          : atlas && questJourney
            ? "Quest Journey"
            : atlas && pathname === "/onboarding"
              ? "Player setup"
              : atlas && pathname.startsWith("/session/")
                ? "Practice session"
                : current.label;
  const workbookWorkspace = workbookRoute || (atlas && pathname === "/workshop");
  const prototypeClass =
    pathname === "/prototype/workbook" || pathname === "/workbooks"
      ? " app-shell--workbook-prototype"
      : "";

  return (
    <div
      className={`app-shell app-shell--${surface}${prototypeClass}${workbookWorkspace ? " app-shell--workbook-workspace" : ""}${atlas ? " app-shell--atlas" : ""}${atlas && collapsed ? " app-shell--atlas-compact" : ""}`}
      data-surface={surface}
      data-desktop-navigation={atlas ? desktopNavigationLayout(pathname) : undefined}
    >
      <CodexPeekProvider>
        <div className="app-shell__frame">
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>

          <Sidebar
            groups={groups}
            activeHref={active?.href}
            atlas={atlas}
            atlasHome={atlasHome}
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
          />

          <div className="app-shell__workspace">
            <header
              className={atlas && pathname === "/workshop" ? "topbar topbar--workshop" : "topbar"}
            >
              {atlas && (
                <Link
                  href={atlasHome}
                  className="focus-home-link"
                  aria-label="Sound Uncharted home"
                >
                  <AtlasCompass />
                  <span>Sound Uncharted</span>
                </Link>
              )}
              <div className="topbar__location">
                {atlas ? (
                  groupLabel && <span className="topbar__eyebrow">{groupLabel}</span>
                ) : (
                  <span className="topbar__eyebrow">
                    {surface === "lab"
                      ? "PRACTICE LAB"
                      : surface === "codex"
                        ? "CODEX"
                        : "INSTRUMENT HUD"}
                  </span>
                )}
                <strong>{workspaceTitle}</strong>
              </div>
              {atlas ? (
                <nav className="focus-header-links" aria-label="Application navigation">
                  {items
                    .filter((item) => ["paths", "quests", "workbooks"].includes(item.icon))
                    .map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={item.href === active?.href ? "page" : undefined}
                      >
                        {item.label}
                      </Link>
                    ))}
                </nav>
              ) : workbookWorkspace ? (
                <nav className="workbook-app-navigation" aria-label="Application navigation">
                  {items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={item.href === active?.href ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  ))}
                  {!atlas && (
                    <Link href="/workbooks" aria-current="page">
                      Workbooks
                    </Link>
                  )}
                </nav>
              ) : null}
              <MobileNavigationMenu key={pathname} groups={groups} activeHref={active?.href} />
            </header>

            <main className="app-content" id="main-content" tabIndex={-1}>
              <LearningObjectiveLocationContext.Provider value={setObjectiveLocation}>
                {children}
              </LearningObjectiveLocationContext.Provider>
            </main>
          </div>

          <MobileNav items={items.filter((item) => item.mobile)} activeHref={active?.href} />
        </div>
      </CodexPeekProvider>
    </div>
  );
}
