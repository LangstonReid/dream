"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  Heart,
  Loader2,
  Mail,
  Phone,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdminSelect } from "@/app/admin/_components/admin-select";
import type {
  AdminAttendee,
  PaginatedAdminAttendees,
} from "@/app/api/admin/attendees/route";
import type { AdminMatch } from "@/app/api/admin/matches/route";
import { Avatar } from "@/components/atoms/avatar";
import { useAuth } from "@/lib/hooks/use-auth";

type MatchFilter = "all" | "matched" | "unmatched";
type SortKey = "matches" | "name" | "email" | "createdAt" | "lastActivity";
const PAGE_SIZE = 20;

const FILTERS: { key: MatchFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "matched", label: "Has Active Matches" },
  { key: "unmatched", label: "No Active Matches" },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "matches", label: "Most Active Matches" },
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "createdAt", label: "Joined Event" },
  { key: "lastActivity", label: "Last Activity" },
];

const AVATAR_COLORS = [
  "var(--brand-purple)",
  "var(--warning-fg)",
  "var(--primary)",
  "var(--info-fg)",
];

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function readableOccupation(value: string | null): string | null {
  if (!value) return null;
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function attendeeMatchKey(attendeeId: string, eventId: string): string {
  return `${attendeeId}:${eventId}`;
}

function isActiveMatch(match: AdminMatch): boolean {
  return !["declined", "deleted"].includes(match.status);
}

function activeMatchCount(matches: AdminMatch[]): number {
  return matches.filter(isActiveMatch).length;
}

function matchStatusLabel(matches: AdminMatch[]): string {
  const activeCount = activeMatchCount(matches);
  if (activeCount > 0) {
    return `${activeCount} active match${activeCount === 1 ? "" : "es"}`;
  }
  if (matches.some((match) => match.status === "declined")) {
    return "Declined only";
  }
  return "No active matches";
}

function lastActivityLabel(iso: string | null): string {
  return iso ? formatDate(iso) : "No activity yet";
}

function attendeeStatusLabel(attendee: AdminAttendee): string {
  if (attendee.activeMatchCount > 0) {
    return `${attendee.activeMatchCount} active match${
      attendee.activeMatchCount === 1 ? "" : "es"
    }`;
  }
  if (attendee.hasDeclinedMatches) return "Declined only";
  return "No active matches";
}

function SectionLabel({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent sm:text-[12px] sm:tracking-[0.22em]">
      {children}
    </p>
  );
}

function RowSkeleton(): React.ReactElement {
  return (
    <tr className="animate-pulse">
      {[1, 2, 3, 4].map((item) => (
        <td key={item} className="px-5 py-4">
          <div className="h-3 w-full bg-surface-2" />
        </td>
      ))}
    </tr>
  );
}

function SubmissionPanel({
  title,
  kind,
  items,
}: {
  title: string;
  kind: "dream" | "give";
  items: AdminAttendee["dreams"];
}): React.ReactElement {
  const Icon = kind === "dream" ? Sparkles : Heart;
  return (
    <section className="rounded-lg border border-border bg-surface px-5 py-5 sm:px-6 sm:py-6">
      <SectionLabel>{title}</SectionLabel>
      {items.length === 0 ? (
        <p className="mt-5 text-sm italic text-text-faint">
          No {title.toLowerCase()} submitted.
        </p>
      ) : (
        <div className="mt-5 space-y-0">
          {items.map((item) => (
            <div
              key={item.id}
              className="border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
            >
              <div className="flex items-start gap-3">
                <Icon
                  size={14}
                  className={[
                    "mt-1 shrink-0",
                    kind === "dream" ? "text-primary" : "text-accent",
                  ].join(" ")}
                />
                <div className="min-w-0">
                  <p className="break-words text-base leading-snug text-heading">
                    {item.description}
                  </p>
                  {(item.category || (item.tags && item.tags.length > 0)) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {item.category && (
                        <span className="text-xs font-medium text-primary">
                          {item.category.replace(/_/g, " ")}
                        </span>
                      )}
                      {(item.tags ?? []).map((tag) => (
                        <span key={tag} className="text-xs text-text-dim">
                          {tag.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function MatchStatus({ status }: { status: string }): React.ReactElement {
  const accepted = ["accepted", "unlocked", "notified"].includes(status);
  return (
    <span
      className={[
        "inline-flex rounded-full px-3 py-1 text-sm font-medium capitalize",
        accepted
          ? "bg-warning-bg text-primary"
          : "bg-success-bg text-success-fg",
      ].join(" ")}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

function MatchHistory({
  attendee,
  matches,
}: {
  attendee: AdminAttendee;
  matches: AdminMatch[];
}): React.ReactElement {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-lg font-bold text-heading">Match History</h2>
      </div>
      {matches.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-text-dim sm:px-6">
          No match history for this attendee yet.
        </p>
      ) : (
        matches.map((match, index) => {
          const attendeeIsGiver = match.giverAttendeeId === attendee.id;
          const otherName = attendeeIsGiver
            ? match.receiverName
            : match.giverName;
          const direction = attendeeIsGiver
            ? `${attendee.name} is giving to ${match.receiverName}`
            : `${match.giverName} is giving to ${attendee.name}`;

          return (
            <article
              key={match.id}
              className="grid gap-4 border-b border-border px-5 py-5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_150px] sm:px-6"
            >
              <div className="flex min-w-0 gap-4">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{
                    backgroundColor:
                      AVATAR_COLORS[index % AVATAR_COLORS.length],
                  }}
                >
                  {initials(otherName)}
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg font-bold leading-tight text-heading">
                    {otherName}
                  </h3>
                  <p className="mt-1 text-sm text-text-dim">
                    {match.eventName ||
                      attendee.eventName ||
                      "Event unavailable"}
                  </p>
                  <p className="mt-4 break-words text-sm leading-relaxed text-text-dim">
                    {direction}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center">
                <div className="text-left sm:text-right">
                  <p className="font-serif text-2xl font-bold leading-none text-primary">
                    {formatDate(match.createdAt)}
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-text-dim">
                    Created
                  </p>
                </div>
                <MatchStatus status={match.status} />
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}

function AttendeeDetail({
  attendee,
  matchHistory,
  onBack,
}: {
  attendee: AdminAttendee;
  matchHistory: AdminMatch[];
  onBack: () => void;
}): React.ReactElement {
  const occupation = readableOccupation(attendee.occupation);
  const activeMatchesCount = activeMatchCount(matchHistory);
  const status = matchStatusLabel(matchHistory);

  return (
    <div className="space-y-6 sm:space-y-7">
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
          onClick={onBack}
          className="font-medium text-primary hover:underline"
        >
          Attendees
        </button>
        <span className="mx-2">›</span>
        <span>{attendee.name}</span>
      </nav>

      <section className="grid gap-5 rounded-lg border border-border bg-surface px-5 py-6 sm:grid-cols-[auto_minmax(0,1fr)_160px] sm:items-center sm:px-6 lg:px-7">
        <Avatar
          photoUrl={attendee.photoUrl}
          name={attendee.name}
          email={attendee.email}
          size="xl"
          className="h-20 w-20 bg-brand-purple text-2xl text-white sm:h-24 sm:w-24 sm:text-3xl"
        />
        <div className="min-w-0">
          <h1 className="break-words font-serif text-[34px] font-bold leading-tight text-heading sm:text-[42px]">
            {attendee.name}
          </h1>
          <p className="mt-1 break-words text-base text-text-dim">
            {[occupation, attendee.eventName].filter(Boolean).join(" · ") ||
              "No profile details"}
          </p>
          <span
            className={[
              "mt-4 inline-flex rounded-full px-3 py-1 text-sm font-medium",
              activeMatchesCount > 0
                ? "bg-warning-bg text-primary"
                : "bg-success-bg text-success-fg",
            ].join(" ")}
          >
            {status}
          </span>
        </div>
        <div className="sm:text-right">
          <p className="font-serif text-[48px] font-bold leading-none text-primary">
            {activeMatchesCount}
          </p>
          <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-text-dim">
            Active Matches
          </p>
        </div>
      </section>

      <section className="grid gap-4 border-y border-border py-5 md:grid-cols-3">
        <a
          href={`mailto:${attendee.email}`}
          className="min-w-0 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-primary hover:underline"
        >
          <Mail size={14} className="mr-2 inline-block align-[-2px]" />
          <span className="break-all">{attendee.email}</span>
        </a>
        <div className="rounded-md border border-border bg-surface px-4 py-3">
          <SectionLabel>Joined Event</SectionLabel>
          <p className="mt-2 text-sm text-heading">
            {formatDate(attendee.createdAt)}
          </p>
        </div>
        <div className="rounded-md border border-border bg-surface px-4 py-3">
          <SectionLabel>Last Activity</SectionLabel>
          <p className="mt-2 text-sm text-heading">
            {lastActivityLabel(attendee.lastActivity)}
          </p>
        </div>
        {attendee.phone && (
          <a
            href={`tel:${attendee.phone.replace(/\s+/g, "")}`}
            className="min-w-0 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-primary hover:underline"
          >
            <Phone size={14} className="mr-2 inline-block align-[-2px]" />
            <span className="break-all">{attendee.phone}</span>
          </a>
        )}
        {attendee.personalLink && (
          <a
            href={attendee.personalLink}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-primary hover:underline md:col-span-2"
          >
            <ExternalLink
              size={14}
              className="mr-2 inline-block align-[-2px]"
            />
            <span className="break-all">
              {attendee.personalLink.replace(/^https?:\/\//, "")}
            </span>
          </a>
        )}
        {attendee.oneLiner && (
          <div className="rounded-md border border-border bg-surface px-4 py-3 md:col-span-3">
            <SectionLabel>One Liner</SectionLabel>
            <p className="mt-2 break-words text-sm leading-relaxed text-heading">
              {attendee.oneLiner}
            </p>
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <SubmissionPanel
          title={`Dreams (${attendee.dreams.length})`}
          kind="dream"
          items={attendee.dreams}
        />
        <SubmissionPanel
          title={`Gives (${attendee.gives.length})`}
          kind="give"
          items={attendee.gives}
        />
      </div>

      <MatchHistory attendee={attendee} matches={matchHistory} />

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={15} />
        Back to attendees
      </button>
    </div>
  );
}

export default function AdminAttendeesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [matchFilter, setMatchFilter] = useState<MatchFilter>("all");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("matches");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const isSuperAdmin = profile?.userRole === "super_admin";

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
    isLoading: attendeesLoading,
    isFetching,
    isError: attendeesIsError,
  } = useQuery({
    queryKey: [
      "admin-attendees",
      page,
      debouncedSearch,
      matchFilter,
      eventFilter,
      sortKey,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        match: matchFilter,
        event: eventFilter,
        sort: sortKey,
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const response = await fetch(`/api/admin/attendees?${params}`);
      const json = await response.json();
      if (!json.success) throw new Error("Could not load attendees.");
      return json.data as PaginatedAdminAttendees;
    },
    enabled: !!isSuperAdmin,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const {
    data: matches = [],
    isLoading: matchesLoading,
    isError: matchesIsError,
  } = useQuery({
    queryKey: ["admin-matches"],
    queryFn: async () => {
      const response = await fetch("/api/admin/matches");
      const json = await response.json();
      if (!json.success) throw new Error("Could not load matches.");
      return (json.data ?? []) as AdminMatch[];
    },
    enabled: !!isSuperAdmin,
    staleTime: 30_000,
  });

  const matchesByAttendee = useMemo(() => {
    const map = new Map<string, AdminMatch[]>();
    for (const match of matches) {
      for (const attendeeId of [
        match.giverAttendeeId,
        match.receiverAttendeeId,
      ]) {
        if (!attendeeId) continue;
        const key = attendeeMatchKey(attendeeId, match.eventId);
        const list = map.get(key) ?? [];
        list.push(match);
        map.set(key, list);
      }
    }
    return map;
  }, [matches]);

  const attendees = paginatedData?.attendees ?? [];
  const total = paginatedData?.total ?? 0;
  const eventOptions = paginatedData?.eventOptions ?? [];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const loading = attendeesLoading || matchesLoading;
  const error =
    attendeesIsError || matchesIsError ? "Could not load attendees." : null;
  const hasActiveFilters =
    !!debouncedSearch || matchFilter !== "all" || eventFilter !== "all";

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const activeAttendee = useMemo(
    () => attendees.find((attendee) => attendee.id === activeId) ?? null,
    [attendees, activeId],
  );
  const activeMatches = useMemo(
    () =>
      activeAttendee
        ? (matchesByAttendee.get(
            attendeeMatchKey(activeAttendee.id, activeAttendee.eventId),
          ) ?? [])
        : [],
    [activeAttendee, matchesByAttendee],
  );

  if (activeAttendee) {
    return (
      <div className="-mx-6 -my-8 min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:-mx-8 lg:px-8">
        <div className="w-full max-w-[1420px]">
          <AttendeeDetail
            attendee={activeAttendee}
            matchHistory={activeMatches}
            onBack={() => setActiveId(null)}
          />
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
          <span>Attendees</span>
        </nav>

        <header>
          <h1 className="font-serif text-[38px] font-bold leading-tight tracking-tight text-heading sm:text-[44px]">
            Attendees
          </h1>
          <p className="mt-1.5 text-base text-text-dim">
            {total.toLocaleString()} attendees across all events
          </p>
        </header>

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={18}
              className="absolute left-5 top-1/2 -translate-y-1/2 text-text-faint"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Search name, email, role, event, dream, or give..."
              className="h-11 w-full rounded-sm border border-border bg-surface pl-11 pr-10 text-sm text-heading outline-none transition-colors placeholder:text-text-faint focus:border-primary sm:h-12 sm:pr-11 sm:text-base"
            />
            {(isSearchPending || isFetching) && search && (
              <Loader2
                size={16}
                className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-primary"
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => {
                  setMatchFilter(filter.key);
                  setPage(1);
                }}
                className={[
                  "h-11 rounded-sm border px-4 text-sm font-medium transition-colors sm:h-12 sm:px-5 sm:text-base",
                  matchFilter === filter.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-2 text-text-dim hover:border-primary",
                ].join(" ")}
              >
                {filter.label}
              </button>
            ))}
            <AdminSelect
              value={eventFilter}
              onChange={(value) => {
                setEventFilter(value);
                setPage(1);
              }}
              options={[
                { value: "all", label: "All Events" },
                ...eventOptions.map((event) => ({
                  value: event.id,
                  label: event.name,
                })),
              ]}
              ariaLabel="Filter attendees by event"
              searchable
              searchPlaceholder="Search events..."
              emptyMessage="No events found."
              className="col-span-2 h-11 min-w-[220px] sm:h-12"
            />
            <AdminSelect
              value={sortKey}
              onChange={(value) => {
                setSortKey(value as SortKey);
                setPage(1);
              }}
              options={SORT_OPTIONS.map((option) => ({
                value: option.key,
                label: option.label,
              }))}
              ariaLabel="Sort attendees"
              className="col-span-2 h-11 min-w-[200px] sm:h-12"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-danger-bd bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border bg-surface">
                  <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Name
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Events by Email
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Active Matches
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [0, 1, 2, 3, 4, 5].map((item) => <RowSkeleton key={item} />)
                ) : attendees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-sm text-text-dim"
                    >
                      {hasActiveFilters
                        ? "No attendees match your filters."
                        : "No attendees found."}
                    </td>
                  </tr>
                ) : (
                  attendees.map((attendee) => {
                    return (
                      <tr
                        key={attendee.id}
                        tabIndex={0}
                        onClick={() => setActiveId(attendee.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setActiveId(attendee.id);
                          }
                        }}
                        className="cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-surface-2 focus:bg-surface-2 focus:outline-none"
                      >
                        <td className="px-5 py-4">
                          <div className="flex min-w-0 items-center gap-4">
                            <Avatar
                              photoUrl={attendee.photoUrl}
                              name={attendee.name}
                              email={attendee.email}
                              size="lg"
                              className="h-11 w-11 bg-brand-purple text-sm text-white"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-serif text-lg font-bold leading-tight text-heading">
                                {attendee.name}
                              </p>
                              <p className="truncate text-sm text-text-dim">
                                {[
                                  readableOccupation(attendee.occupation),
                                  attendee.eventName,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "No profile details"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-primary">
                          {attendeeStatusLabel(attendee)}
                        </td>
                        <td className="px-5 py-4 text-right text-text-dim">
                          {attendee.eventRecordCount}
                        </td>
                        <td className="px-5 py-4 text-right font-serif text-xl font-bold text-primary">
                          {attendee.activeMatchCount}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden">
            {loading ? (
              [0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse border-b border-border px-5 py-4 last:border-b-0"
                >
                  <div className="h-4 w-32 bg-surface-2" />
                  <div className="mt-3 h-3 w-full bg-surface-2" />
                </div>
              ))
            ) : attendees.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-text-dim">
                {hasActiveFilters
                  ? "No attendees match your filters."
                  : "No attendees found."}
              </div>
            ) : (
              attendees.map((attendee) => {
                return (
                  <button
                    key={attendee.id}
                    type="button"
                    onClick={() => setActiveId(attendee.id)}
                    className="block w-full border-b border-border px-5 py-4 text-left last:border-b-0"
                  >
                    <div className="flex gap-4">
                      <Avatar
                        photoUrl={attendee.photoUrl}
                        name={attendee.name}
                        email={attendee.email}
                        size="lg"
                        className="h-11 w-11 bg-brand-purple text-sm text-white"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-lg font-bold leading-tight text-heading">
                          {attendee.name}
                        </p>
                        <p className="mt-1 break-words text-sm text-text-dim">
                          {[
                            readableOccupation(attendee.occupation),
                            attendee.eventName,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "No profile details"}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                          <span className="text-primary">
                            {attendeeStatusLabel(attendee)}
                          </span>
                          <span className="text-text-dim">
                            {attendee.eventRecordCount} event record
                            {attendee.eventRecordCount === 1 ? "" : "s"}
                          </span>
                          <span className="font-serif text-xl font-bold text-primary">
                            {attendee.activeMatchCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {!loading && totalPages > 1 && (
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
      </div>
    </div>
  );
}
