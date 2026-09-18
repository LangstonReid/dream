"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  Hexagon,
  Loader2,
  MapPin,
  Search,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminSelect } from "@/app/admin/_components/admin-select";
import type { AdminEventAttendee } from "@/app/api/admin/events/[id]/attendees/route";
import type {
  AdminEvent,
  PaginatedAdminEvents,
} from "@/app/api/admin/events/route";
import { useAuth } from "@/lib/hooks/use-auth";

type StatusFilter = "all" | "active" | "draft" | "closed";
type SortKey = "recent" | "name" | "attendees" | "matches";
const PAGE_SIZE = 20;

interface EventDetailsState {
  attendees: AdminEventAttendee[];
  loading: boolean;
  error: string | null;
}

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Live" },
  { key: "draft", label: "Draft" },
  { key: "closed", label: "Closed" },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "recent", label: "Recent" },
  { key: "name", label: "Name" },
  { key: "attendees", label: "Attendees" },
  { key: "matches", label: "Matches" },
];

const TERM_RULES: { pattern: RegExp; terms: string[] }[] = [
  { pattern: /\bctos?\b/i, terms: ["CTOs"] },
  { pattern: /\bsaas\b/i, terms: ["SaaS"] },
  { pattern: /\bfounders?\b/i, terms: ["Founders"] },
  { pattern: /\bco-?founders?\b/i, terms: ["Co-founder"] },
  { pattern: /\bregression testing\b/i, terms: ["Regression testing"] },
  { pattern: /\bai features?\b/i, terms: ["AI features"] }, // copy-ok: attendee topic label
  { pattern: /\bqa engineers?\b/i, terms: ["QA engineers"] },
  { pattern: /\bproduct teams?\b/i, terms: ["Product teams"] },
  { pattern: /\bai evaluation\b/i, terms: ["AI evaluation"] }, // copy-ok: attendee topic label
  { pattern: /\bcustomer-facing apps?\b/i, terms: ["Customer apps"] },
  { pattern: /\bmentors?|\bmentorship\b/i, terms: ["Mentorship"] },
  { pattern: /\bpricing\b/i, terms: ["Pricing"] },
  { pattern: /\bpilots?\b/i, terms: ["Pilots"] },
  { pattern: /\bfeedback loops?\b/i, terms: ["Feedback loops"] },
  {
    pattern: /\bangel investors?|\bangel checks?\b/i,
    terms: ["Angel investors"],
  },
  { pattern: /\bpre-?seed\b/i, terms: ["Pre-seed"] },
  { pattern: /\bhealth-?tech\b/i, terms: ["Health-tech"] },
  { pattern: /\bproduct designers?\b/i, terms: ["Product designer"] },
  { pattern: /\bonboarding\b/i, terms: ["Onboarding"] },
  { pattern: /\bmvp validation\b/i, terms: ["MVP validation"] },
  { pattern: /\bintroductions?|\bintros?\b/i, terms: ["Introductions"] },
  { pattern: /\bai tooling\b/i, terms: ["AI tooling"] }, // copy-ok: attendee topic label
  { pattern: /\bqa process\b/i, terms: ["QA process"] },
  { pattern: /\btesting checklist\b/i, terms: ["Testing checklist"] },
  { pattern: /\bhallucinations?\b/i, terms: ["Hallucinations"] },
  { pattern: /\buser interviews?\b/i, terms: ["User interviews"] },
  { pattern: /\bworkflow automation\b/i, terms: ["Workflow automation"] },
  { pattern: /\bconfusing states?\b/i, terms: ["Confusing states"] },
  { pattern: /\bfundraising narrative\b/i, terms: ["Fundraising narrative"] },
  { pattern: /\bfundraising\b/i, terms: ["Fundraising"] },
];

const TERM_STOP_WORDS = new Set([
  "about",
  "actively",
  "advise",
  "also",
  "around",
  "better",
  "companies",
  "compare",
  "current",
  "early",
  "experiences",
  "features",
  "help",
  "hoping",
  "improve",
  "including",
  "interested",
  "looking",
  "need",
  "people",
  "practical",
  "review",
  "searching",
  "seeking",
  "someone",
  "stage",
  "suggest",
  "teams",
  "test",
  "think",
  "through",
  "want",
  "with",
]);

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function statusLabel(status: string): string {
  if (status === "active") return "Live";
  if (status === "draft") return "Draft";
  if (status === "archived") return "Closed";
  return status.replace(/_/g, " ");
}

function statusClasses(status: string): string {
  if (status === "active") return "bg-warning-bg text-primary";
  if (status === "draft") return "bg-success-bg text-success-fg";
  return "bg-surface-3 text-text-dim";
}

function normalizeTerm(term: string): string {
  const compact = term
    .replace(/[_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, "");

  if (!compact) return "";
  return compact
    .split(" ")
    .map((word) => {
      if (/^(ai|qa|cto|ctos|saas|mvp|gtm)$/i.test(word)) {
        return word.toUpperCase().replace("SAAS", "SaaS");
      }
      return `${word[0].toUpperCase()}${word.slice(1).toLowerCase()}`;
    })
    .join(" ");
}

function extractCompactTerms(description: string): string[] {
  const source = description.replace(/[’]/g, "'").replace(/[–, ]/g, "-");
  const terms: string[] = [];

  for (const rule of TERM_RULES) {
    if (rule.pattern.test(source)) terms.push(...rule.terms);
  }

  const words =
    source
      .match(/[a-z0-9][a-z0-9'-]*/gi)
      ?.map((word) => word.replace(/^i'm$/i, "").replace(/^i$/i, ""))
      .map((word) => word.toLowerCase())
      .filter(
        (word) =>
          word.length > 2 &&
          !TERM_STOP_WORDS.has(word) &&
          !["the", "and", "for", "who", "can", "has", "our", "are"].includes(
            word,
          ),
      ) ?? [];

  for (let index = 0; index < words.length; index += 1) {
    const single = normalizeTerm(words[index]);
    const pair = normalizeTerm(words.slice(index, index + 2).join(" "));
    if (single.length >= 4 && single.length <= 18) terms.push(single);
    if (pair.length >= 8 && pair.length <= 28) terms.push(pair);
  }

  return Array.from(new Set(terms)).slice(0, 8);
}

function collectTerms(
  attendees: AdminEventAttendee[],
  kind: "dreams" | "gives",
): string[] {
  const counts = new Map<string, number>();
  for (const attendee of attendees) {
    for (const item of attendee[kind]) {
      for (const term of extractCompactTerms(item.description)) {
        counts.set(term, (counts.get(term) ?? 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([term]) => term)
    .slice(0, 10);
}

function fallbackTerms(event: AdminEvent): string[] {
  return [
    statusLabel(event.status),
    `${event.attendeeCount.toLocaleString()} attendees`,
    `Created ${formatDate(event.createdAt)}`,
  ];
}

function EventSkeleton(): React.ReactElement {
  return (
    <div className="rounded-lg border border-border bg-surface px-5 py-5 sm:px-6 sm:py-6">
      <div className="animate-pulse space-y-5">
        <div className="h-7 w-56 bg-surface-2 sm:w-72" />
        <div className="h-4 w-[520px] max-w-full bg-surface-2" />
        <div className="flex gap-5">
          <div className="h-4 w-28 bg-surface-2" />
          <div className="h-4 w-28 bg-surface-2" />
          <div className="h-4 w-28 bg-surface-2" />
        </div>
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
    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent sm:text-[12px] sm:tracking-[0.22em]">
      {children}
    </p>
  );
}

function EventStats({
  event,
  matchCount,
}: {
  event: AdminEvent;
  matchCount: number;
}): React.ReactElement {
  const average =
    event.attendeeCount > 0 ? matchCount / event.attendeeCount : 0;
  const acceptRate =
    matchCount > 0
      ? Math.min(
          100,
          Math.round((matchCount / Math.max(event.attendeeCount, 1)) * 100),
        )
      : 0;

  return (
    <div className="min-w-0">
      <SectionLabel>Event Stats</SectionLabel>
      <dl className="mt-3 space-y-0">
        {[
          ["Attendees", event.attendeeCount.toLocaleString()],
          ["Matches Created", matchCount.toLocaleString()],
          ["Match density", `${acceptRate}%`],
          ["Avg. matches / person", average.toFixed(1)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-4 border-b border-border py-2.5"
          >
            <dt className="text-sm text-text-dim sm:text-base">{label}</dt>
            <dd
              className={[
                "font-bold",
                label === "Matches Created" ? "text-primary" : "text-heading",
              ].join(" ")}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TermList({
  title,
  terms,
  emptyText,
}: {
  title: string;
  terms: string[];
  emptyText: string;
}): React.ReactElement {
  return (
    <div className="min-w-0">
      <SectionLabel>{title}</SectionLabel>
      {terms.length === 0 ? (
        <p className="mt-4 text-sm text-text-dim">{emptyText}</p>
      ) : (
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-2.5 sm:gap-x-4">
          {terms.map((term, index) => (
            <span
              key={term}
              className={[
                "max-w-full break-words leading-snug",
                index < 2 ? "text-base font-medium text-primary" : "",
                index >= 2 && index < 5
                  ? "text-sm font-semibold text-heading"
                  : "",
                index >= 5 ? "text-sm text-text-dim" : "",
              ].join(" ")}
            >
              {term}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function AttendeePreview({
  eventId,
  attendees,
}: {
  eventId: string;
  attendees: AdminEventAttendee[];
}): React.ReactElement {
  return (
    <div className="min-w-0 lg:col-span-3">
      <div className="mb-3">
        <SectionLabel>Attendees</SectionLabel>
      </div>
      <div className="space-y-3 sm:hidden">
        {attendees.slice(0, 4).map((attendee) => (
          <div
            key={attendee.id}
            className="rounded-md border border-border bg-surface p-3.5"
          >
            <p className="break-words font-serif text-base font-bold text-heading">
              {attendee.name}
            </p>
            <p className="mt-1 break-all text-sm text-text-dim">
              {attendee.email}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                  Dreams
                </p>
                <p className="mt-1 font-semibold text-primary">
                  {attendee.dreams.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                  Gives
                </p>
                <p className="mt-1 font-semibold text-primary">
                  {attendee.gives.length}
                </p>
              </div>
            </div>
          </div>
        ))}
        {attendees.length === 0 && (
          <div className="rounded-md border border-border bg-surface px-4 py-8 text-center text-sm text-text-dim">
            No attendees registered for this event.
          </div>
        )}
      </div>
      <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
        <table className="w-full min-w-[620px] text-sm sm:min-w-[760px]">
          <thead>
            <tr className="border-b border-border bg-surface">
              <th className="px-4 py-3 text-left text-[12px] font-bold uppercase tracking-[0.18em] text-accent sm:px-5">
                Name
              </th>
              <th className="px-4 py-3 text-left text-[12px] font-bold uppercase tracking-[0.18em] text-accent sm:px-5">
                Email
              </th>
              <th className="px-4 py-3 text-right text-[12px] font-bold uppercase tracking-[0.18em] text-accent sm:px-5">
                Dreams
              </th>
              <th className="px-4 py-3 text-right text-[12px] font-bold uppercase tracking-[0.18em] text-accent sm:px-5">
                Gives
              </th>
            </tr>
          </thead>
          <tbody>
            {attendees.slice(0, 4).map((attendee) => (
              <tr
                key={attendee.id}
                className="border-b border-border last:border-b-0"
              >
                <td className="px-4 py-4 font-serif text-base font-bold text-heading sm:px-5">
                  {attendee.name}
                </td>
                <td className="px-4 py-4 text-text-dim sm:px-5">
                  {attendee.email}
                </td>
                <td className="px-4 py-4 text-right font-semibold text-primary sm:px-5">
                  {attendee.dreams.length}
                </td>
                <td className="px-4 py-4 text-right font-semibold text-primary sm:px-5">
                  {attendee.gives.length}
                </td>
              </tr>
            ))}
            {attendees.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="px-5 py-8 text-center text-sm text-text-dim"
                >
                  No attendees registered for this event.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Link
        href={`/admin/events/${eventId}`}
        className="mt-5 inline-flex max-w-full break-words text-sm font-medium text-primary hover:underline"
      >
        View all {attendees.length.toLocaleString()} attendees -&gt;
      </Link>
    </div>
  );
}

function EventCard({
  event,
  isOpen,
  details,
  matchCount,
  onToggle,
}: {
  event: AdminEvent;
  isOpen: boolean;
  details: EventDetailsState | undefined;
  matchCount: number;
  onToggle: () => void;
}): React.ReactElement {
  const attendees = details?.attendees ?? [];
  const dreamTerms = collectTerms(attendees, "dreams");
  const giveTerms = collectTerms(attendees, "gives");
  const headerTerms =
    isOpen && dreamTerms.length > 0
      ? dreamTerms.slice(0, 4)
      : fallbackTerms(event);

  return (
    <article className="relative overflow-hidden rounded-lg border border-border bg-surface">
      <button
        type="button"
        onClick={onToggle}
        className="grid w-full grid-cols-[minmax(0,1fr)_20px] gap-x-4 gap-y-4 px-5 py-5 pr-20 text-left transition-colors hover:bg-surface-2 sm:px-6 sm:py-5 sm:pr-24 lg:grid-cols-[minmax(0,1fr)_minmax(240px,380px)_20px] lg:gap-5 lg:pr-28"
        aria-expanded={isOpen}
      >
        <div className="col-start-1 row-start-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-xl font-bold leading-tight text-heading sm:text-[22px]">
              {event.name}
            </h2>
            <span
              className={[
                "rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
                statusClasses(event.status),
              ].join(" ")}
            >
              {event.status === "active" ? "• " : ""}
              {statusLabel(event.status)}
            </span>
          </div>
          <p className="mt-2 break-words text-sm text-text-dim">
            Organized by{" "}
            <span className="text-primary">
              {event.organizerName ?? event.organizerEmail}
            </span>
            {" · "}
            <span>{event.organizerEmail}</span>
            {" · "}
            <span>{formatDate(event.createdAt)}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-text-dim sm:gap-x-7">
            <span className="inline-flex items-center gap-2">
              <Users size={16} className="text-info-fg" />
              <span className="font-bold text-heading">
                {event.attendeeCount.toLocaleString()}
              </span>
              attendees
            </span>
            <span className="inline-flex items-center gap-2 text-primary">
              <Hexagon size={14} />
              <span className="font-bold">{matchCount.toLocaleString()}</span>
              matches
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin size={15} className="text-primary" />
              {event.tenantId
                ? `Tenant ${event.tenantId.slice(0, 8)}`
                : "Network event"}
            </span>
          </div>
        </div>

        <div className="col-span-2 col-start-1 row-start-2 hidden min-w-0 flex-wrap items-start gap-x-3 gap-y-2 pt-0.5 text-sm sm:flex lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-end lg:gap-x-4 lg:text-right">
          {headerTerms.map((term, index) => (
            <span
              key={term}
              className={[
                "max-w-full break-words",
                index < 2 ? "font-medium text-primary" : "text-text-faint",
              ].join(" ")}
            >
              {term}
            </span>
          ))}
        </div>

        <span className="col-start-2 row-start-1 self-start justify-self-end pt-1 text-text-dim lg:col-start-3 lg:self-center lg:pt-0">
          {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </span>
      </button>

      <Link
        href={`/admin/events/${event.id}`}
        className="absolute right-5 top-5 z-10 text-sm font-medium text-primary hover:underline sm:right-6"
      >
        View
      </Link>

      {isOpen && (
        <div className="overflow-hidden border-t border-border px-5 py-5 sm:px-6 sm:py-6">
          {details?.loading ? (
            <div className="grid animate-pulse gap-5 sm:gap-6 lg:grid-cols-3">
              <div className="space-y-4">
                <div className="h-4 w-36 bg-surface-2" />
                <div className="h-44 bg-surface-2" />
              </div>
              <div className="space-y-4">
                <div className="h-4 w-44 bg-surface-2" />
                <div className="h-32 bg-surface-2" />
              </div>
              <div className="space-y-4">
                <div className="h-4 w-44 bg-surface-2" />
                <div className="h-32 bg-surface-2" />
              </div>
            </div>
          ) : details?.error ? (
            <p className="text-sm text-danger-fg">{details.error}</p>
          ) : (
            <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
              <EventStats event={event} matchCount={matchCount} />
              <TermList
                title="Dreams In This Room"
                terms={dreamTerms}
                emptyText="No dreams submitted for this event yet."
              />
              <TermList
                title="Gives In This Room"
                terms={giveTerms}
                emptyText="No gives submitted for this event yet."
              />
              <AttendeePreview eventId={event.id} attendees={attendees} />
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function AdminEventsPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [detailsByEvent, setDetailsByEvent] = useState<
    Record<string, EventDetailsState>
  >({});
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("recent");

  const isSuperAdmin = profile?.userRole === "super_admin";

  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && !isSuperAdmin) router.replace("/dashboard");
  }, [user, profile, isSuperAdmin, router]);

  // Debounce search input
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
    queryKey: ["admin-events", page, debouncedSearch, statusFilter, sortKey],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        status: statusFilter,
        sort: sortKey,
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const response = await fetch(`/api/admin/events?${params}`);
      const json = await response.json();
      if (!json.success) throw new Error("Could not load events.");
      return json.data as PaginatedAdminEvents;
    },
    enabled: !!isSuperAdmin,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const events = paginatedData?.events ?? [];
  const total = paginatedData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const error = isError ? "Could not load events." : null;

  function loadEventDetails(eventId: string) {
    if (
      detailsByEvent[eventId]?.attendees.length ||
      detailsByEvent[eventId]?.loading
    )
      return;
    setDetailsByEvent((current) => ({
      ...current,
      [eventId]: { attendees: [], loading: true, error: null },
    }));
    fetch(`/api/admin/events/${eventId}/attendees`)
      .then((response) => response.json())
      .then((json) => {
        setDetailsByEvent((current) => ({
          ...current,
          [eventId]: {
            attendees: json.success ? (json.data ?? []) : [],
            loading: false,
            error: json.success ? null : "Could not load event details.",
          },
        }));
      })
      .catch(() => {
        setDetailsByEvent((current) => ({
          ...current,
          [eventId]: {
            attendees: [],
            loading: false,
            error: "Could not load event details.",
          },
        }));
      });
  }

  function toggleEvent(eventId: string) {
    const nextId = openEventId === eventId ? null : eventId;
    setOpenEventId(nextId);
    if (nextId) loadEventDetails(nextId);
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
          <span>Events</span>
        </nav>

        <header>
          <h1 className="font-serif text-[38px] font-bold leading-tight tracking-tight text-heading sm:text-[44px]">
            Events
          </h1>
          <p className="mt-1.5 text-base text-text-dim">
            {total.toLocaleString()} total events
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
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search events, organizers, tenants..."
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
                  setStatusFilter(filter.key);
                  setPage(1);
                }}
                className={[
                  "h-11 rounded-sm border px-4 text-sm font-medium transition-colors sm:h-12 sm:px-5 sm:text-base",
                  statusFilter === filter.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-2 text-text-dim hover:border-primary",
                ].join(" ")}
              >
                {filter.label}
              </button>
            ))}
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
              ariaLabel="Sort events"
              className="col-span-2 h-11 min-w-[160px] sm:h-12"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-danger-bd bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            {error}
          </div>
        )}

        <section className="space-y-0">
          {loading ? (
            [0, 1, 2, 3].map((item) => <EventSkeleton key={item} />)
          ) : events.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface px-5 py-10 text-center text-text-dim sm:px-6 sm:py-12">
              {debouncedSearch || statusFilter !== "all"
                ? "No events match your filters."
                : "No events found."}
            </div>
          ) : (
            events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isOpen={openEventId === event.id}
                details={detailsByEvent[event.id]}
                matchCount={event.matchCount}
                onToggle={() => toggleEvent(event.id)}
              />
            ))
          )}
        </section>

        {!loading && totalPages > 1 && (
          <div className="flex max-w-full items-center justify-center gap-2 px-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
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
              onClick={() => setPage((p) => p + 1)}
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
