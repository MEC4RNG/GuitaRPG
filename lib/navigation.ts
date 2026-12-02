export type AppSurface = "hud" | "codex" | "lab";

export type NavigationItem = {
  label: string;
  href: string;
  icon:
    | "home"
    | "paths"
    | "generate"
    | "quests"
    | "training"
    | "character"
    | "skills"
    | "history"
    | "codex"
    | "profile"
    | "workshop"
    | "workbooks"
    | "arpeggio";
  surface: AppSurface;
  mobile?: boolean;
  shortLabel?: string;
  primaryAction?: boolean;
};

export type NavigationGroup = {
  label: string | null;
  items: NavigationItem[];
};

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    label: "Play",
    items: [
      { label: "Home", href: "/", icon: "home", surface: "hud", mobile: true },
      {
        label: "Generate",
        href: "/generate",
        icon: "generate",
        surface: "hud",
        mobile: true,
        primaryAction: true,
      },
      { label: "Quests", href: "/quests", icon: "quests", surface: "hud" },
      { label: "Training", href: "/training", icon: "training", surface: "hud" },
    ],
  },
  {
    label: "Development",
    items: [
      { label: "Character", href: "/character", icon: "character", surface: "lab" },
      { label: "Skills", href: "/skills", icon: "skills", surface: "lab", mobile: true },
      { label: "History", href: "/history", icon: "history", surface: "lab" },
    ],
  },
  {
    label: "Learn",
    items: [{ label: "Codex", href: "/codex", icon: "codex", surface: "codex", mobile: true }],
  },
  {
    label: "System",
    items: [{ label: "Profile", href: "/profile", icon: "profile", surface: "hud", mobile: true }],
  },
];

export const ALL_NAVIGATION_ITEMS = NAVIGATION_GROUPS.flatMap((group) => group.items);

export const MOBILE_NAVIGATION_ITEMS = ALL_NAVIGATION_ITEMS.filter((item) => item.mobile);

export function studioNavigationGroups(
  homeHref: string,
  arpeggioBuilder: boolean,
): NavigationGroup[] {
  return [
    {
      label: null,
      items: [{ label: "Home", href: homeHref, icon: "home", surface: "hud", mobile: true }],
    },
    {
      label: "Develop",
      items: [
        { label: "Learning Paths", href: "/learn/paths", icon: "paths", surface: "lab" },
        { label: "Training", href: "/training", icon: "training", surface: "hud", mobile: true },
        { label: "Skills", href: "/skills", icon: "skills", surface: "lab" },
        { label: "Codex", href: "/codex", icon: "codex", surface: "codex", mobile: true },
        { label: "Workshop", href: "/workshop", icon: "workshop", surface: "hud" },
        { label: "Practice History", href: "/history", icon: "history", surface: "lab" },
      ],
    },
    {
      label: "Play",
      items: [
        {
          label: "Quest Library",
          shortLabel: "Quests",
          href: "/quests",
          icon: "quests",
          surface: "hud",
          mobile: true,
        },
        { label: "Quest Generator", href: "/generate", icon: "generate", surface: "hud" },
        { label: "Character", href: "/character", icon: "character", surface: "lab" },
      ],
    },
    {
      label: "Tools",
      items: [
        { label: "Workbooks", href: "/workbooks", icon: "workbooks", surface: "hud", mobile: true },
        ...(arpeggioBuilder ? [ARPEGGIO_BUILDER] : []),
      ],
    },
    {
      label: "Account",
      items: [{ label: "Profile", href: "/profile", icon: "profile", surface: "hud" }],
    },
  ];
}

const ARPEGGIO_BUILDER: NavigationItem = {
  label: "Arpeggio Builder",
  href: "/prototype/codex-v2/advanced-arpeggio-builder",
  icon: "arpeggio",
  surface: "codex",
};

// Collections leave room for the site rail. Detail and practice routes use the header.
const browseRoutes = new Set([
  "/",
  "/prototype/studio-atlas/home",
  "/quests",
  "/learn/paths",
  "/skills",
  "/codex",
  "/history",
]);

export function desktopNavigationLayout(pathname: string) {
  if (pathname === "/workbooks") return "workbooks";
  return browseRoutes.has(pathname) ? "browse" : "focus";
}

export function isRouteActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findActiveNavigationItem(pathname: string, items: NavigationItem[]) {
  const direct = items.find((item) => isRouteActive(pathname, item.href));
  if (direct) return direct;
  if (isRouteActive(pathname, "/prototype/codex-v2"))
    return items.find((item) => item.href === "/codex");
  if (pathname.startsWith("/quest/")) return items.find((item) => item.href === "/quests");
  if (pathname === "/prototype/studio-atlas/home")
    return items.find((item) => item.icon === "home");
}

export function getNavigationItem(pathname: string) {
  return findActiveNavigationItem(pathname, ALL_NAVIGATION_ITEMS) ?? ALL_NAVIGATION_ITEMS[0];
}

export function getSurfaceForPath(pathname: string): AppSurface {
  if (pathname === "/session" || pathname.startsWith("/session/")) return "hud";
  return getNavigationItem(pathname).surface;
}
