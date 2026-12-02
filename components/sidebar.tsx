import Link from "next/link";

import type { NavigationGroup } from "@/lib/navigation";

import { NavigationIcon } from "./navigation-icon";
import { AtlasCompass } from "./studio-atlas-primitives";

type SidebarProps = {
  groups: NavigationGroup[];
  activeHref?: string;
  atlas?: boolean;
  atlasHome?: string;
  collapsed?: boolean;
  onToggle?: () => void;
};

export function Sidebar({
  groups,
  activeHref,
  atlas = false,
  atlasHome = "/",
  collapsed = false,
  onToggle,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar__brand">
        <Link
          className="brand-mark"
          href={atlas ? atlasHome : "/"}
          aria-label="Sound Uncharted home, Practice operating system"
        >
          <span className="brand-mark__glyph" aria-hidden="true">
            {atlas ? <AtlasCompass /> : "SU"}
          </span>
          <span className="sidebar__brand-copy">
            <strong>Sound Uncharted</strong>
            <small aria-hidden="true">Practice OS</small>
          </span>
        </Link>
      </div>
      {atlas ? (
        <button
          className="atlas-rail-toggle"
          type="button"
          aria-expanded={!collapsed}
          aria-controls="primary-sidebar-links"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggle}
        >
          <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
          <span className="atlas-rail-label">{collapsed ? "Expand" : "Collapse"}</span>
        </button>
      ) : null}

      <nav className="sidebar__nav" id="primary-sidebar-links">
        {groups.map((group) => (
          <div
            className="nav-group"
            key={group.label ?? "home"}
            role={group.label ? "group" : undefined}
            aria-labelledby={group.label ? `nav-${group.label}` : undefined}
          >
            {group.label ? <h2 id={`nav-${group.label}`}>{group.label}</h2> : null}
            <div className="nav-group__items">
              {group.items.map((item) => {
                const active = activeHref === item.href;
                return (
                  <Link
                    className={`nav-link${active ? " nav-link--active" : ""}`}
                    href={item.href}
                    aria-label={atlas ? item.label : undefined}
                    title={atlas && collapsed ? item.label : undefined}
                    key={item.href}
                    aria-current={active ? "page" : undefined}
                  >
                    <NavigationIcon icon={item.icon} />
                    <span className="atlas-rail-label">{item.label}</span>
                    {item.primaryAction ? <span className="nav-link__signal">+</span> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="sidebar__footer">
        <span>
          <strong>Practice · Progress · Adapt</strong>
          <small>Build your guitar journey</small>
        </span>
      </div>
    </aside>
  );
}
