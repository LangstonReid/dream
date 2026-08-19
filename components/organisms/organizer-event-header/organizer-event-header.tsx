"use client";

import { ArrowLeft, Check, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type EventHeaderTab =
  | "overview"
  | "analytics"
  | "attendees"
  | "matches"
  | "dreams"
  | "gives";

interface OrganizerEventHeaderProps {
  eventId: string;
  eventName: string;
  eventDateLabel: string;
  status: string;
  activeTab: EventHeaderTab;
  backHref?: string;
}

const tabs: Array<{
  id: EventHeaderTab;
  label: string;
  href: (eventId: string) => string;
}> = [
  {
    id: "overview",
    label: "Overview",
    href: (eventId) => `/dashboard/events/${eventId}`,
  },
  {
    id: "analytics",
    label: "Analytics",
    href: (eventId) => `/dashboard/events/${eventId}/analytics`,
  },
  {
    id: "attendees",
    label: "Attendees",
    href: (eventId) => `/dashboard/events/${eventId}/members`,
  },
  {
    id: "matches",
    label: "Matches",
    href: (eventId) => `/dashboard/events/${eventId}/matches`,
  },
  {
    id: "dreams",
    label: "Dreams",
    href: (eventId) => `/dashboard/events/${eventId}/dreams`,
  },
  {
    id: "gives",
    label: "Gives",
    href: (eventId) => `/dashboard/events/${eventId}/gives`,
  },
];

function statusLabel(status: string): string {
  if (status === "active") return "Published";
  if (status === "archived") return "Archived";
  return "Draft";
}

function StatusPill({ status }: { status: string }): React.ReactElement {
  return (
    <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
      {status === "active" && <Check size={14} />}
      {statusLabel(status)}
    </span>
  );
}

export function OrganizerEventHeader({
  eventId,
  eventName,
  eventDateLabel,
  status,
  activeTab,
  backHref = "/dashboard",
}: OrganizerEventHeaderProps): React.ReactElement {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState<EventHeaderTab | null>(null);
  const displayedActiveTab = pendingTab ?? activeTab;

  useEffect(() => {
    if (pendingTab === activeTab) setPendingTab(null);
  }, [activeTab, pendingTab]);

  const activeTabLabel =
    tabs.find((tab) => tab.id === displayedActiveTab)?.label ?? "Overview";

  return (
    <section className="z-20 w-full overflow-x-hidden border-b border-border bg-background lg:sticky lg:top-0">
      <div className="grid w-full min-w-0 max-w-full gap-3 px-4 py-4 sm:px-6 lg:min-h-[96px] lg:grid-cols-[120px_minmax(0,280px)_1fr] lg:items-center lg:gap-5 lg:px-8 xl:grid-cols-[130px_minmax(240px,400px)_minmax(420px,1fr)_auto] xl:gap-6 xl:px-10">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 lg:block">
          <Link
            href={backHref}
            className="flex shrink-0 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft size={16} />
            Your Events
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="event-tab-menu"
            className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-sm border border-border-strong bg-white2 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground shadow-sm transition-colors hover:border-primary/40 hover:text-foreground lg:hidden"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
            <span className="truncate">{activeTabLabel}</span>
          </button>
        </div>

        <div className="min-w-0 border-border-strong lg:border-l lg:pl-6">
          <h1 className="truncate text-[30px] font-normal leading-tight tracking-normal text-heading sm:text-[38px] lg:text-[36px] xl:text-[42px]">
            {eventName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{eventDateLabel}</p>
        </div>

        <nav className="hidden min-w-0 items-center justify-between gap-x-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:flex xl:gap-x-6">
          <span className="flex items-center gap-x-4 xl:gap-x-6">
            {tabs.map((tab) => {
              const isActive = tab.id === displayedActiveTab;
              return (
                <Link
                  key={tab.id}
                  onClick={() => setPendingTab(tab.id)}
                  className={[
                    "border-b-2 pb-3 transition-colors",
                    isActive
                      ? "border-primary text-primary"
                      : "border-transparent hover:text-foreground",
                  ].join(" ")}
                  href={tab.href(eventId)}
                >
                  {tab.label}
                </Link>
              );
            })}
          </span>
          <span className="xl:hidden">
            <StatusPill status={status} />
          </span>
        </nav>

        <div className="hidden xl:flex justify-end">
          <StatusPill status={status} />
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 lg:hidden">
          <StatusPill status={status} />
        </div>

        {menuOpen && (
          <nav
            id="event-tab-menu"
            className="grid overflow-hidden rounded-lg border border-border-strong bg-white2 shadow-sm lg:hidden"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === displayedActiveTab;
              return (
                <Link
                  key={tab.id}
                  href={tab.href(eventId)}
                  onClick={() => {
                    setPendingTab(tab.id);
                    setMenuOpen(false);
                  }}
                  className={[
                    "flex items-center justify-between border-b border-border px-4 py-3 text-sm font-semibold uppercase tracking-[0.12em] last:border-0",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-hover hover:text-foreground",
                  ].join(" ")}
                >
                  {tab.label}
                  {isActive && (
                    <span className="h-2 w-2 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </section>
  );
}
