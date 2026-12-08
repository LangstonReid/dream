"use client";

/**
 * The one dashboard header.
 *
 * Everything sits on a single 64px row: the event name takes the slack between
 * the back control and the tabs, so a long name gets its space from the layout
 * rather than from an ellipsis. Below `lg` the tabs collapse into a menu, and
 * below `sm` the name moves to a second row so it keeps its full width.
 */

import {
  BarChart3,
  ChevronLeft,
  Gift,
  Heart,
  LayoutGrid,
  Menu,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { StatusPill } from "@/components/atoms/status-pill/status-pill";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { Tooltip } from "@/components/atoms/tooltip";
import { AccountMenu } from "@/components/organisms/dashboard-navbar/account-menu";
import { resolveStatus } from "@/lib/organizer/vocabulary";
import type { EventStatus } from "@/types/entities";

export type EventHeaderTab =
  | "overview"
  | "analytics"
  | "attendees"
  | "matches"
  | "dreams"
  | "gives";

const TABS: Array<{
  id: EventHeaderTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  href: (eventId: string) => string;
}> = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutGrid,
    href: (id) => `/dashboard/events/${id}`,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
    href: (id) => `/dashboard/events/${id}/analytics`,
  },
  {
    id: "attendees",
    label: "Attendees",
    icon: Users,
    href: (id) => `/dashboard/events/${id}/members`,
  },
  {
    id: "matches",
    label: "Matches",
    icon: Sparkles,
    href: (id) => `/dashboard/events/${id}/matches`,
  },
  {
    id: "dreams",
    label: "Dreams",
    icon: Heart,
    href: (id) => `/dashboard/events/${id}/dreams`,
  },
  {
    id: "gives",
    label: "Gives",
    icon: Gift,
    href: (id) => `/dashboard/events/${id}/gives`,
  },
];

export function OrganizerEventHeader({
  eventId,
  eventName,
  status,
  activeTab,
  backHref = "/dashboard",
}: {
  eventId: string;
  eventName: string;
  status: EventStatus;
  activeTab: EventHeaderTab;
  backHref?: string;
}): React.ReactElement {
  const [menuOpen, setMenuOpen] = useState(false);
  // The tab the organizer just clicked. It is highlighted straight away, while
  // the next screen is still on its way, and cleared once the page has changed.
  const [pendingTab, setPendingTab] = useState<EventHeaderTab | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new active tab means the navigation finished, so the pending one is done
  useEffect(() => {
    setPendingTab(null);
  }, [activeTab]);
  const shownTab = pendingTab ?? activeTab;
  const [truncated, setTruncated] = useState(false);
  // A state ref: flipping `truncated` swaps the Tooltip wrapper for a bare
  // span, which remounts this element and must re-attach the observer.
  const [nameEl, setNameEl] = useState<HTMLSpanElement | null>(null);

  // Only offer the name in a tooltip when it is actually cut off.
  // biome-ignore lint/correctness/useExhaustiveDependencies: eventName changes the text being measured, so a new event must re-check
  useEffect(() => {
    const el = nameEl;
    if (!el) return;
    const check = () => setTruncated(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [nameEl, eventName]);

  const nameNode = (
    <span
      ref={setNameEl}
      className="block truncate text-[15px] font-bold text-heading"
    >
      {eventName}
    </span>
  );

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0 lg:px-8">
        <Link
          href="/dashboard"
          aria-label="Dream dashboard"
          className="hidden shrink-0 text-primary transition-opacity hover:opacity-80 sm:block"
        >
          <Sparkles size={22} strokeWidth={2.2} aria-hidden="true" />
        </Link>

        {/* Below sm the back control is an icon so it still fits the row. */}
        <Link
          href={backHref}
          aria-label="Back to your events"
          className="-ml-1 inline-flex shrink-0 items-center gap-1 rounded-sm p-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground sm:ml-0 sm:py-1.5 sm:pl-0 sm:pr-2"
        >
          <ChevronLeft size={18} aria-hidden="true" />
          <span className="hidden sm:inline">Your events</span>
        </Link>

        <StatusPill status={resolveStatus(status)} />

        {/* The flexible middle. Long names eat this space before they truncate.
            Below sm the name drops to its own row so it is not squeezed. */}
        <div className="order-last flex min-w-0 basis-full items-baseline gap-2 sm:order-none sm:flex-1 sm:basis-auto">
          {truncated ? (
            <Tooltip label={eventName} className="min-w-0 flex-1">
              {nameNode}
            </Tooltip>
          ) : (
            <span className="min-w-0 flex-1">{nameNode}</span>
          )}
        </div>

        <nav
          aria-label="Event pages"
          className="hidden shrink-0 items-center gap-1 lg:flex"
        >
          {TABS.map((tab) => {
            const isActive = tab.id === shownTab;
            const Icon = tab.icon;
            const link = (
              <Link
                href={tab.href(eventId)}
                onClick={() => setPendingTab(tab.id)}
                aria-current={isActive ? "page" : undefined}
                aria-label={tab.label}
                className={[
                  "flex h-16 items-center gap-1.5 border-b-2 px-2.5 text-[13px] font-semibold transition-colors xl:px-3",
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                <Icon size={15} className="shrink-0 xl:hidden" />
                <span className="hidden xl:inline">{tab.label}</span>
              </Link>
            );
            return (
              <span key={tab.id} className="xl:contents">
                <span className="xl:hidden">
                  <Tooltip label={tab.label} side="bottom">
                    {link}
                  </Tooltip>
                </span>
                <span className="hidden xl:block">{link}</span>
              </span>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <ThemeToggle />
          <AccountMenu compact />
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label="Pages"
            className="rounded-sm p-2 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground lg:hidden"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Event pages"
          className="grid border-t border-border bg-surface lg:hidden"
        >
          {TABS.map((tab) => {
            const isActive = tab.id === shownTab;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.id}
                href={tab.href(eventId)}
                onClick={() => {
                  setPendingTab(tab.id);
                  setMenuOpen(false);
                }}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "flex items-center gap-2.5 border-b border-border px-5 py-3 text-sm font-semibold last:border-0",
                  isActive
                    ? "bg-primary-tint text-primary"
                    : "text-muted-foreground hover:bg-hover hover:text-foreground",
                ].join(" ")}
              >
                <Icon size={16} />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
