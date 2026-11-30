import Link from "next/link";

import type { NavigationItem } from "@/lib/navigation";

import { NavigationIcon } from "./navigation-icon";

type MobileNavProps = {
  items: NavigationItem[];
  activeHref?: string;
};

export function MobileNav({ items, activeHref }: MobileNavProps) {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {items.map((item) => {
        const active = activeHref === item.href;
        return (
          <Link
            className={[
              "mobile-nav__item",
              active ? "mobile-nav__item--active" : "",
              item.primaryAction ? "mobile-nav__item--primary" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            href={item.href}
            key={item.href}
            aria-current={active ? "page" : undefined}
          >
            <span className="mobile-nav__icon">
              <NavigationIcon icon={item.icon} />
            </span>
            <span>{item.shortLabel ?? item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
