"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { NavigationGroup } from "@/lib/navigation";

import { NavigationIcon } from "./navigation-icon";

export function MobileNavigationMenu({
  groups,
  activeHref,
}: {
  groups: NavigationGroup[];
  activeHref?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (dialogRef.current?.open && !triggerRef.current?.getClientRects().length) {
        dialogRef.current.close();
      }
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function closeMenu() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        ref={triggerRef}
        className="mobile-menu-button"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="mobile-navigation-menu"
        aria-label="Open navigation menu"
        onClick={() => {
          dialogRef.current?.showModal();
          setOpen(true);
          dialogRef.current?.querySelector<HTMLAnchorElement>("a[href]")?.focus();
        }}
      >
        <span aria-hidden="true">☰</span> Menu
      </button>
      <dialog
        ref={dialogRef}
        id="mobile-navigation-menu"
        className="mobile-menu-panel"
        aria-label="Navigation menu"
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <div className="mobile-menu-content">
          <div className="mobile-menu-panel__header">
            <strong>Navigate</strong>
            <button type="button" onClick={closeMenu} aria-label="Close navigation menu">
              ×
            </button>
          </div>
          <nav aria-label="All navigation">
            {groups.map((group) => (
              <div
                className="mobile-menu-group"
                key={group.label ?? "home"}
                role={group.label ? "group" : undefined}
                aria-labelledby={group.label ? `menu-${group.label}` : undefined}
              >
                {group.label ? <h2 id={`menu-${group.label}`}>{group.label}</h2> : null}
                <div>
                  {group.items.map((item) => {
                    const active = item.href === activeHref;
                    return (
                      <Link
                        className={`mobile-menu-link${active ? " mobile-menu-link--active" : ""}`}
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={closeMenu}
                      >
                        <NavigationIcon icon={item.icon} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      </dialog>
    </>
  );
}
