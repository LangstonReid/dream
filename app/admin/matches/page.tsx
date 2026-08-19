"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  Loader2,
  Search,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { AdminEvent } from "@/app/api/admin/events/route";
import { MatchPanelView } from "@/components/organisms/match-panel-view/match-panel-view";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CardSkeleton(): React.ReactElement {
  return (
    <div className="animate-pulse rounded-lg border border-border bg-surface p-5">
      <div className="h-5 w-2/3 bg-surface-2" />
      <div className="mt-3 h-3 w-1/2 bg-surface-2" />
      <div className="mt-6 h-px bg-surface-2" />
      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="h-9 bg-surface-2" />
        <div className="h-9 bg-surface-2" />
      </div>
    </div>
  );
}

function SectionLabel({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
      {children}
    </p>
  );
}

function statusLabel(status: string): string {
  if (!status) return "Draft";
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminMatchesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeEvent, setActiveEvent] = useState<AdminEvent | null>(null);
  const [page, setPage] = useState(1);
  const isSuperAdmin = profile?.userRole === "super_admin";

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const isSearchPending = search !== debouncedSearch;

  const {
    data: paginatedData,
    isLoading: loading,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ["admin-match-events", page, debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        status: "all",
        sort: "recent",
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const response = await fetch(`/api/admin/events?${params}`);
      const json = await response.json();
      if (!json.success) throw new Error("Could not load events.");
      return json.data as {
        events: AdminEvent[];
        total: number;
        page: number;
        limit: number;
      };
    },
    enabled: !!isSuperAdmin,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const events = paginatedData?.events ?? [];
  const total = paginatedData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const error = isError ? "Could not load events." : null;

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  if (activeEvent) {
    return (
      <div className="-mx-6 -my-8 min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:-mx-8 lg:px-8">
        <div className="w-full max-w-[1420px] space-y-6 sm:space-y-7">
          <nav className="text-sm text-text-dim" aria-label="Breadcrumb">
            <Link
              href="/admin"
              className="font-medium text-primary hover:underline"
            >
              Dashboard
            </Link>
            <span className="mx-2">›</span>
            <button
              type="button"
              onClick={() => setActiveEvent(null)}
              className="font-medium text-primary hover:underline"
            >
              Matches
            </button>
            <span className="mx-2">›</span>
            <span>{activeEvent.name}</span>
          </nav>

          <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="font-serif text-[38px] font-bold leading-tight tracking-tight text-heading sm:text-[44px]">
                Matches
              </h1>
              <p className="mt-1.5 text-base text-text-dim">
                {activeEvent.name} match panel
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveEvent(null)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-border bg-surface-2 px-4 text-sm font-medium text-text-dim transition-colors hover:border-primary hover:text-primary"
            >
              <ArrowLeft size={16} />
              All Events
            </button>
          </header>

          <section className="grid gap-5 rounded-lg border border-border bg-surface px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:px-7">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="break-words font-serif text-[30px] font-bold leading-tight text-heading sm:text-[36px]">
                  {activeEvent.name}
                </h2>
                <span className="rounded-full bg-warning-bg px-3 py-1 text-sm font-medium text-primary">
                  {statusLabel(activeEvent.status)}
                </span>
              </div>
              <p className="mt-2 break-words text-base text-text-dim">
                Organizer:{" "}
                <span className="text-primary">
                  {activeEvent.organizerName ?? activeEvent.organizerEmail}
                </span>
              </p>
              <p className="mt-1 text-sm text-text-dim">
                Tenant {activeEvent.tenantId?.slice(0, 8) ?? "unassigned"} ·{" "}
                {activeEvent.aiMatchSurfacingThreshold}% AI threshold
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 text-left lg:text-right">
              <div>
                <p className="font-serif text-3xl font-bold leading-none text-primary">
                  {activeEvent.attendeeCount}
                </p>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-text-dim">
                  Attendees
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-heading">
                  {formatDate(activeEvent.createdAt)}
                </p>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-text-dim">
                  Created
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-heading">
                  {formatDate(activeEvent.lastActivity)}
                </p>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-text-dim">
                  Activity
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-surface px-5 py-5 sm:px-6 lg:px-7">
            <MatchPanelView
              eventId={activeEvent.id}
              initialTab="past"
              manualMatchLabel="Create Match"
              headerSlot={
                <div>
                  <SectionLabel>Event Match Panel</SectionLabel>
                  <p className="mt-2 text-sm text-text-dim">
                    Review existing matches or generate new AI suggestions for
                    this event.
                  </p>
                </div>
              }
            />
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-6 -my-8 min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:-mx-8 lg:px-8">
      <div className="w-full max-w-[1420px] space-y-6 sm:space-y-7">
        <nav className="text-sm text-text-dim" aria-label="Breadcrumb">
          <Link
            href="/admin"
            className="font-medium text-primary hover:underline"
          >
            Dashboard
          </Link>
          <span className="mx-2">›</span>
          <span>Matches</span>
        </nav>

        <header className="flex items-start gap-3">
          <span className="mt-2 text-text-dim">
            <ArrowLeftRight size={22} />
          </span>
          <div>
            <h1 className="font-serif text-[38px] font-bold leading-tight tracking-tight text-heading sm:text-[44px]">
              Matches
            </h1>
            <p className="mt-1.5 text-base text-text-dim">
              Tap an event to manage its match panel.
            </p>
          </div>
        </header>

        <div className="relative">
          <Search
            size={18}
            className="absolute left-5 top-1/2 -translate-y-1/2 text-text-faint"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by event name, organizer name, or email..."
            className="h-12 w-full rounded-sm border border-border bg-surface pl-12 pr-10 text-sm text-heading outline-none transition-colors placeholder:text-text-faint focus:border-primary sm:pr-11 sm:text-base"
          />
          {(isSearchPending || isFetching) && search && (
            <Loader2
              size={16}
              className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-primary"
            />
          )}
        </div>

        {error && (
          <div className="rounded-md border border-danger-bd bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <CardSkeleton key={item} />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface py-16 text-center">
            <p className="text-sm italic text-text-dim">
              {debouncedSearch
                ? "No events match your search."
                : "No events found."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => setActiveEvent(event)}
                  className="rounded-lg border border-border bg-surface p-5 text-left transition-all hover:border-primary hover:shadow-sm focus:outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-serif text-xl font-bold leading-tight text-heading">
                        {event.name}
                      </p>
                      <p className="mt-2 truncate text-sm text-text-dim">
                        {event.organizerName ?? event.organizerEmail}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sm text-text-dim">
                      <Users size={15} />
                      {event.attendeeCount}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-5 border-t border-border pt-4">
                    <div>
                      <SectionLabel>Date Created</SectionLabel>
                      <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-heading">
                        <Calendar size={14} className="text-text-dim" />
                        {formatDate(event.createdAt)}
                      </p>
                    </div>
                    <div>
                      <SectionLabel>Last Activity</SectionLabel>
                      <p className="mt-2 text-sm text-heading">
                        {formatDate(event.lastActivity)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex max-w-full items-center justify-center gap-2 px-2 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="h-10 shrink-0 rounded-sm border border-border bg-surface px-3 text-sm font-medium text-text-dim transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="flex h-10 shrink-0 items-center justify-center rounded-sm border border-primary bg-primary px-3 text-sm font-medium text-primary-foreground">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="h-10 shrink-0 rounded-sm border border-border bg-surface px-3 text-sm font-medium text-text-dim transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
