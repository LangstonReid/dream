"use client";

import { formatDistanceToNow } from "date-fns";
import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminAttendee } from "@/app/api/admin/attendees/route";
import type { AdminEvent } from "@/app/api/admin/events/route";
import type { AdminMatch } from "@/app/api/admin/matches/route";
import { useAdminActivity, useAdminStats } from "@/lib/hooks/use-admin";
import { useAuth } from "@/lib/hooks/use-auth";

type Timeframe = "today" | "week" | "month" | "all";

const TIMEFRAMES: { key: Timeframe; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
];

const STATUS_COLORS = [
  "var(--accent)",
  "var(--brand-purple)",
  "var(--info-fg)",
  "var(--border-strong)",
];
const AVATAR_COLORS = [
  "var(--primary)",
  "var(--accent)",
  "var(--brand-purple)",
  "var(--info-fg)",
];

const ACTION_LABEL: Record<string, string> = {
  "event.created": "created event",
  "event.updated": "updated event",
  "event.activated": "activated event",
  "event.archived": "closed event",
  "event.closed": "closed event",
  "event.deleted": "deleted event",
  "attendee.invited": "invited an attendee to",
  "attendees.bulk_invited": "bulk-invited attendees to",
  "attendee.invite_resent": "resent an invite for",
  "attendee.deleted": "removed an attendee from",
  "attendee.onboarding_completed": "joined",
  "attendee.profile_updated": "updated their profile in",
  "match.created": "created a match in",
  "match.ai_accepted": "accepted a suggestion in",
  "match.notified": "sent a match notification in",
  "match.accepted": "accepted a match in",
  "match.declined": "declined a match in",
  "match.deleted": "removed a match in",
  "contact.revealed": "revealed contact info in",
  "suggestion.rejected": "rejected a suggestion in",
};

function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]/g, " ");
}

function formatCompact(value: number | undefined): string {
  if (value === undefined) return "-";
  if (value >= 1000) {
    const compact = value / 1000;
    return `${Number.isInteger(compact) ? compact.toFixed(0) : compact.toFixed(1)}k`;
  }
  return value.toLocaleString();
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function timeframeDate(key: Timeframe): Date | null {
  const now = new Date();
  if (key === "today")
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (key === "week") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d;
  }
  if (key === "month") {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 1);
    return d;
  }
  return null;
}

function withinTimeframe(iso: string | null, key: Timeframe): boolean {
  if (!iso) return false;
  const start = timeframeDate(key);
  if (!start) return true;
  return new Date(iso).getTime() >= start.getTime();
}

function normalizePoints(
  values: number[],
  width: number,
  height: number,
): string {
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const spread = Math.max(max - min, 1);
  return values
    .map((value, index) => {
      const x = (index / Math.max(values.length - 1, 1)) * width;
      const y = height - ((value - min) / spread) * (height - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function dailyCounts(
  rows: { createdAt: string }[],
  days: number,
  end = new Date(),
): number[] {
  const today = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));

  const counts = Array.from({ length: days }, () => 0);
  for (const row of rows) {
    const created = new Date(row.createdAt);
    const createdDay = new Date(
      created.getFullYear(),
      created.getMonth(),
      created.getDate(),
    );
    const index = Math.floor(
      (createdDay.getTime() - start.getTime()) / 86_400_000,
    );
    if (index >= 0 && index < counts.length) counts[index] += 1;
  }
  return counts;
}

function collectTerms(
  items: {
    category: string | null;
    tags: string[] | null;
    description: string;
  }[],
): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const terms = [
      item.category,
      ...(item.tags ?? []),
      ...item.description
        .split(/[,.]/)
        .map((part) => part.trim())
        .filter((part) => part.length > 3 && part.length < 28)
        .slice(0, 1),
    ].filter((term): term is string => !!term);

    for (const raw of terms) {
      const term = raw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
      if (!term) continue;
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([term]) => term);

  return sorted.slice(0, 12);
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}): React.ReactElement {
  return (
    <article className="min-h-28 rounded-lg border border-border bg-surface px-5 py-4 shadow-[var(--card-shadow)] sm:min-h-32 sm:px-6 sm:py-5">
      <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-text-faint">
        {label}
      </p>
      <div className="mt-4">
        <div>
          <p className="font-serif text-[30px] font-bold leading-none tracking-tight text-heading sm:text-[36px]">
            {value}
          </p>
          <p className="mt-2.5 text-sm font-semibold text-accent">{detail}</p>
        </div>
      </div>
    </article>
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

function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <section
      className={[
        "rounded-lg border border-border bg-surface shadow-[var(--card-shadow)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </section>
  );
}

function EventsStatusDonut({
  total,
  rows,
}: {
  total: number;
  rows: { label: string; count: number; color: string }[];
}): React.ReactElement {
  const safeTotal = Math.max(total, 1);
  let cursor = 0;
  const stops = rows
    .map((row) => {
      const start = cursor;
      const end = cursor + (row.count / safeTotal) * 100;
      cursor = end;
      return `${row.color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <Panel className="min-h-[285px] px-5 py-5 sm:min-h-[330px] sm:px-6 sm:py-6">
      <h2 className="text-lg font-bold text-heading">Events by Status</h2>
      <div className="mt-6 flex justify-center sm:mt-8">
        <div
          className="relative h-32 w-32 rounded-full sm:h-36 sm:w-36"
          style={{
            background: rows.some((row) => row.count > 0)
              ? `conic-gradient(${stops})`
              : "var(--surface-3)",
          }}
          aria-hidden="true"
        >
          <div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-surface">
            <span className="font-serif text-[30px] font-bold leading-none text-heading sm:text-4xl">
              {total.toLocaleString()}
            </span>
            <span className="mt-2 text-[11px] uppercase tracking-[0.18em] text-text-faint">
              Events
            </span>
          </div>
        </div>
      </div>
      <div className="mt-7 space-y-3 sm:mt-8">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-4 text-sm">
            <span
              className="h-3.5 w-3.5 shrink-0"
              style={{ backgroundColor: row.color }}
              aria-hidden="true"
            />
            <span className="flex-1 text-text-dim">{row.label}</span>
            <span className="font-bold text-heading">{row.count}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function OrganizerBars({
  rows,
}: {
  rows: { name: string; count: number }[];
}): React.ReactElement {
  const max = Math.max(...rows.map((row) => row.count), 1);
  return (
    <Panel className="min-h-[285px] px-5 py-5 sm:min-h-[330px] sm:px-6 sm:py-6">
      <h2 className="text-lg font-bold text-heading">Events by Organizer</h2>
      <div className="mt-6 space-y-4">
        {rows.map((row) => (
          <div
            key={row.name}
            className="grid grid-cols-[minmax(0,1fr)_68px_34px] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_86px_44px] sm:gap-4"
          >
            <p className="truncate text-right text-sm text-text-dim">
              {row.name}
            </p>
            <div className="h-5 rounded-full border border-border bg-surface-2">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${Math.max(8, (row.count / max) * 100)}%` }}
              />
            </div>
            <p className="text-sm font-bold text-heading">{row.count}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function TrendPanel({ values }: { values: number[] }): React.ReactElement {
  return (
    <Panel className="min-h-[270px] px-5 py-5 sm:px-6 sm:py-6 lg:col-span-2 lg:min-h-[330px]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 className="text-lg font-bold text-heading">Matches Over Time</h2>
        <span className="text-sm text-accent">Last 30 days</span>
      </div>
      <div className="mt-6 h-36 sm:mt-8 sm:h-44">
        <svg
          viewBox="0 0 560 180"
          className="h-full w-full"
          role="img"
          aria-label="Matches trend chart"
        >
          {[36, 72, 108, 144].map((y) => (
            <line
              key={y}
              x1="0"
              x2="560"
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeWidth="1"
            />
          ))}
          <polygon
            points={`0,180 ${normalizePoints(values, 560, 150)} 560,180`}
            fill="var(--accent)"
            opacity="0.08"
          />
          <polyline
            points={normalizePoints(values, 560, 150)}
            fill="none"
            stroke="var(--accent)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.2"
          />
          <text x="0" y="170" fill="var(--text-faint)" fontSize="11">
            D-30
          </text>
          <text x="270" y="170" fill="var(--text-faint)" fontSize="11">
            D-15
          </text>
          <text x="530" y="170" fill="var(--text-faint)" fontSize="11">
            Today
          </text>
        </svg>
      </div>
    </Panel>
  );
}

function LeaderboardPanel({
  title,
  href,
  columns,
  rows,
}: {
  title: string;
  href: string;
  columns: string[];
  rows: {
    id: string;
    name: string;
    subtitle: string;
    values: (string | number)[];
    accentValueIndex?: number;
  }[];
}): React.ReactElement {
  return (
    <Panel>
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-6 sm:py-5">
        <h2 className="text-lg font-bold text-heading">{title}</h2>
        <Link
          href={href}
          className="shrink-0 text-sm font-medium text-primary hover:underline"
        >
          View all -&gt;
        </Link>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[520px] grid-cols-[minmax(200px,1fr)_repeat(3,72px)] border-b border-border px-5 py-3 text-[11px] font-bold uppercase tracking-[0.16em] text-accent sm:min-w-0 sm:grid-cols-[minmax(220px,1fr)_repeat(3,80px)] sm:px-6">
          <span>{columns[0]}</span>
          {columns.slice(1).map((column) => (
            <span key={column} className="text-right">
              {column}
            </span>
          ))}
        </div>
        <div className="min-w-[520px] sm:min-w-0">
          {rows.map((row, rowIndex) => (
            <div
              key={row.id}
              className="grid min-h-[68px] grid-cols-[minmax(200px,1fr)_repeat(3,72px)] items-center border-b border-border px-5 py-3 last:border-b-0 sm:grid-cols-[minmax(220px,1fr)_repeat(3,80px)] sm:px-6"
            >
              <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{
                    backgroundColor:
                      AVATAR_COLORS[rowIndex % AVATAR_COLORS.length],
                  }}
                >
                  {initials(row.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold leading-tight text-heading">
                    {row.name}
                  </p>
                  <p className="truncate text-sm text-text-dim">
                    {row.subtitle}
                  </p>
                </div>
              </div>
              {row.values.map((value, valueIndex) => (
                <span
                  key={`${row.id}-${valueIndex}`}
                  className={[
                    "text-right text-sm",
                    row.accentValueIndex === valueIndex
                      ? "font-serif text-lg font-bold text-accent"
                      : "text-text-dim",
                  ].join(" ")}
                >
                  {value}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function WordCloudPanel({
  title,
  terms,
}: {
  title: string;
  terms: string[];
}): React.ReactElement {
  return (
    <Panel className="px-5 py-5 sm:px-6 sm:py-6">
      <h2 className="text-lg font-bold text-heading">{title}</h2>
      <p className="mt-2 text-sm text-text-dim">
        Size = frequency across all events
      </p>
      {terms.length === 0 ? (
        <p className="mt-8 text-sm italic text-text-dim">
          No terms found for this timeframe.
        </p>
      ) : (
        <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-3 sm:mt-8 sm:gap-x-5 sm:gap-y-4">
          {terms.map((term, index) => (
            <span
              key={term}
              className={[
                "max-w-full break-words font-serif leading-tight",
                index < 3 ? "text-[23px] text-heading sm:text-[30px]" : "",
                index >= 3 && index < 7
                  ? "text-[20px] text-text-dim sm:text-[24px]"
                  : "",
                index >= 7 ? "text-[17px] text-text-faint sm:text-[20px]" : "",
              ].join(" ")}
            >
              {term}
            </span>
          ))}
        </div>
      )}
    </Panel>
  );
}

function ActivityPanel({
  activity,
  isError,
  isLoading,
}: {
  activity: ReturnType<typeof useAdminActivity>["data"];
  isError: boolean;
  isLoading: boolean;
}): React.ReactElement {
  return (
    <Panel>
      {isLoading ? (
        <div className="space-y-0">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="flex h-14 animate-pulse items-center gap-4 border-b border-border px-5 last:border-b-0 sm:gap-5 sm:px-6"
            >
              <div className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <div className="h-4 flex-1 bg-surface-2" />
              <div className="h-4 w-16 bg-surface-2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="m-5 flex items-center gap-2 rounded-md border border-warning-bd bg-warning-bg px-4 py-3 text-sm text-warning-fg sm:m-8">
          <AlertCircle size={15} className="shrink-0" />
          Activity feed could not be loaded. Please refresh the page.
        </div>
      ) : !activity || activity.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-text-dim sm:px-8">
          No activity yet.
        </p>
      ) : (
        activity.slice(0, 8).map((item, index) => (
          <div
            key={item.id}
            className="grid min-h-14 grid-cols-[10px_minmax(0,1fr)] items-start gap-x-4 gap-y-1 border-b border-border px-5 py-3.5 last:border-b-0 sm:flex sm:items-center sm:gap-5 sm:px-6"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: STATUS_COLORS[index % STATUS_COLORS.length],
              }}
              aria-hidden="true"
            />
            <p className="min-w-0 flex-1 text-sm text-text-dim">
              <span className="font-medium">
                {item.actorName ?? item.actorEmail ?? "System"}
              </span>{" "}
              <span>{actionLabel(item.action)}</span>
              {item.eventName && <span> - {item.eventName}</span>}
            </p>
            <span className="col-start-2 shrink-0 text-sm text-text-faint sm:col-start-auto">
              {formatDistanceToNow(new Date(item.createdAt), {
                addSuffix: true,
              })}
            </span>
          </div>
        ))
      )}
    </Panel>
  );
}

export default function AdminPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [timeframe, setTimeframe] = useState<Timeframe>("all");
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [attendees, setAttendees] = useState<AdminAttendee[]>([]);
  const [matches, setMatches] = useState<AdminMatch[]>([]);
  const [networkLoading, setNetworkLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const isSuperAdmin = profile?.userRole === "super_admin";
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsIsError,
  } = useAdminStats(!!isSuperAdmin);
  const {
    data: activity = [],
    isLoading: activityLoading,
    isError: activityIsError,
  } = useAdminActivity(!!isSuperAdmin);

  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;
    setNetworkLoading(true);
    setNetworkError(null);

    Promise.all([
      fetch("/api/admin/events").then((response) => response.json()),
      fetch("/api/admin/attendees").then((response) => response.json()),
      fetch("/api/admin/matches").then((response) => response.json()),
    ])
      .then(([eventsJson, attendeesJson, matchesJson]) => {
        if (cancelled) return;
        if (eventsJson.success) setEvents(eventsJson.data ?? []);
        if (attendeesJson.success) setAttendees(attendeesJson.data ?? []);
        if (matchesJson.success) setMatches(matchesJson.data ?? []);
        if (
          !eventsJson.success ||
          !attendeesJson.success ||
          !matchesJson.success
        ) {
          setNetworkError("Some network details could not be loaded.");
        }
      })
      .catch(() => {
        if (!cancelled)
          setNetworkError("Some network details could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) {
          setNetworkLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin]);

  const filteredEvents = useMemo(
    () => events.filter((event) => withinTimeframe(event.createdAt, timeframe)),
    [events, timeframe],
  );
  const filteredAttendees = useMemo(
    () =>
      attendees.filter((attendee) =>
        withinTimeframe(attendee.createdAt, timeframe),
      ),
    [attendees, timeframe],
  );
  const filteredMatches = useMemo(
    () =>
      matches.filter((match) => withinTimeframe(match.createdAt, timeframe)),
    [matches, timeframe],
  );

  const eventRows = timeframe === "all" ? events : filteredEvents;
  const attendeeRows = timeframe === "all" ? attendees : filteredAttendees;
  const matchRows = timeframe === "all" ? matches : filteredMatches;

  const userRows = useMemo(
    () =>
      timeframe === "all"
        ? (stats?.recentUsers ?? [])
        : (stats?.recentUsers ?? []).filter((recentUser) =>
            withinTimeframe(recentUser.createdAt, timeframe),
          ),
    [stats?.recentUsers, timeframe],
  );

  const activityRows = useMemo(
    () =>
      timeframe === "all"
        ? activity
        : activity.filter((item) => withinTimeframe(item.createdAt, timeframe)),
    [activity, timeframe],
  );

  const statusRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of eventRows)
      counts.set(event.status, (counts.get(event.status) ?? 0) + 1);
    const ordered = ["active", "draft", "archived"];
    const rows = ordered.map((status, index) => ({
      label: `${status[0].toUpperCase()}${status.slice(1)} Events`,
      count: counts.get(status) ?? 0,
      color: STATUS_COLORS[index],
    }));
    const other =
      eventRows.length - rows.reduce((sum, row) => sum + row.count, 0);
    if (other > 0)
      rows.push({
        label: "Other Events",
        count: other,
        color: STATUS_COLORS[3],
      });
    return rows;
  }, [eventRows]);

  const organizerRows = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        email: string;
        events: number;
        people: number;
        matches: number;
      }
    >();
    const allEventById = new Map(events.map((event) => [event.id, event]));
    for (const event of eventRows) {
      const key = event.organizerEmail || event.organizerName || event.id;
      const current = map.get(key) ?? {
        id: key,
        name:
          event.organizerName ?? event.organizerEmail ?? "Unknown Organizer",
        email: event.organizerEmail,
        events: 0,
        people: 0,
        matches: 0,
      };
      current.events += 1;
      current.people += event.attendeeCount;
      map.set(key, current);
    }
    for (const match of matchRows) {
      const event = allEventById.get(match.eventId);
      if (!event) continue;
      const key = event.organizerEmail || event.organizerName || event.id;
      const current = map.get(key) ?? {
        id: key,
        name:
          event.organizerName ?? event.organizerEmail ?? "Unknown Organizer",
        email: event.organizerEmail,
        events: 0,
        people: 0,
        matches: 0,
      };
      current.matches += 1;
      map.set(key, current);
    }
    return Array.from(map.values())
      .sort(
        (a, b) =>
          b.matches - a.matches || b.people - a.people || b.events - a.events,
      )
      .slice(0, 4);
  }, [events, eventRows, matchRows]);

  const organizerBars = useMemo(
    () =>
      organizerRows.map((row) => ({
        name: row.name,
        count: row.events,
      })),
    [organizerRows],
  );

  const attendeeLeaderboard = useMemo(() => {
    const matchCount = new Map<string, number>();
    for (const match of matchRows) {
      if (match.giverAttendeeId) {
        const key = `${match.giverAttendeeId}:${match.eventId}`;
        matchCount.set(key, (matchCount.get(key) ?? 0) + 1);
      }
      if (match.receiverAttendeeId) {
        const key = `${match.receiverAttendeeId}:${match.eventId}`;
        matchCount.set(key, (matchCount.get(key) ?? 0) + 1);
      }
    }
    return attendeeRows
      .map((attendee) => ({
        id: attendee.id,
        name: attendee.name,
        subtitle: attendee.eventName || "Dream attendee",
        events: 1,
        dreams: attendee.dreams.length,
        gives: attendee.gives.length,
        matches: matchCount.get(`${attendee.id}:${attendee.eventId}`) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.matches - a.matches || b.dreams + b.gives - (a.dreams + a.gives),
      )
      .slice(0, 6);
  }, [attendeeRows, matchRows]);

  const dreamTerms = useMemo(
    () => collectTerms(attendeeRows.flatMap((attendee) => attendee.dreams)),
    [attendeeRows],
  );
  const giveTerms = useMemo(
    () => collectTerms(attendeeRows.flatMap((attendee) => attendee.gives)),
    [attendeeRows],
  );

  const matchTrend = useMemo(() => dailyCounts(matches, 30), [matches]);

  const timeframeEventCount = eventRows.length;
  const timeframeAttendeeCount = attendeeRows.length;
  const timeframeMatchCount = matchRows.length;
  const activeEventCount = eventRows.filter(
    (event) => event.status === "active",
  ).length;
  const totalUsers =
    timeframe === "all" ? (stats?.totalUsers ?? 0) : userRows.length;
  const detailLabel =
    timeframe === "all"
      ? "all time"
      : TIMEFRAMES.find((item) => item.key === timeframe)?.label.toLowerCase();
  const userDetail =
    timeframe === "all"
      ? `${stats?.recentUsers.length ?? 0} recent users`
      : `${userRows.length.toLocaleString()} ${detailLabel}`;

  const metricCards = [
    {
      label: "Total Attendees",
      value: formatCompact(timeframeAttendeeCount),
      detail: `${filteredAttendees.length.toLocaleString()} ${detailLabel}`,
    },
    {
      label: "Total Matches Created",
      value: formatCompact(timeframeMatchCount),
      detail: `${filteredMatches.length.toLocaleString()} ${detailLabel}`,
    },
    {
      label: "Active Events",
      value: formatCompact(activeEventCount),
      detail: `${timeframeEventCount.toLocaleString()} events in view`,
    },
    {
      label: "Total Users",
      value: formatCompact(totalUsers),
      detail: userDetail,
    },
  ];

  return (
    <div className="-mx-6 -my-8 min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:-mx-8 lg:px-8">
      <div className="w-full max-w-[1420px] space-y-6 sm:space-y-8">
        <header>
          <h1 className="font-serif text-[38px] font-bold leading-tight tracking-tight text-heading sm:text-[44px]">
            Network Dashboard
          </h1>
          <p className="mt-1.5 text-base text-text-dim">
            Global oversight across every organizer, event, and match on Dream.
          </p>
        </header>

        {(statsIsError || networkError) && (
          <div className="flex items-center gap-2 rounded-md border border-danger-bd bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            <AlertCircle size={15} className="shrink-0" />
            {statsIsError ? "Could not load stats." : networkError}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statsLoading
            ? [0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="min-h-32 animate-pulse rounded-lg border border-border bg-surface px-6 py-5"
                >
                  <div className="h-4 w-36 bg-surface-2" />
                  <div className="mt-7 h-10 w-24 bg-surface-2" />
                  <div className="mt-5 h-4 w-28 bg-surface-2" />
                </div>
              ))
            : metricCards.map((card) => (
                <MetricCard key={card.label} {...card} />
              ))}
        </section>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-3 text-sm text-text-dim">Showing:</span>
            {TIMEFRAMES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTimeframe(item.key)}
                className={[
                  "rounded-sm border px-5 py-2.5 text-sm font-medium transition-colors",
                  timeframe === item.key
                    ? "border-primary bg-primary text-primary-ink"
                    : "border-border bg-white2 text-text-dim hover:border-primary hover:text-primary",
                ].join(" ")}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <SectionLabel>Platform Overview</SectionLabel>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            <EventsStatusDonut total={eventRows.length} rows={statusRows} />
            <OrganizerBars
              rows={
                organizerBars.length > 0
                  ? organizerBars
                  : [{ name: "No organizers yet", count: 0 }]
              }
            />
            <TrendPanel values={matchTrend} />
          </div>
        </div>

        <div className="space-y-4">
          <SectionLabel>Leaderboards</SectionLabel>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <LeaderboardPanel
              title="Top Organizers"
              href="/admin/events"
              columns={["Name", "Events", "People", "Matches"]}
              rows={organizerRows.map((row) => ({
                id: row.id,
                name: row.name,
                subtitle: row.email || "Organizer",
                values: [
                  row.events,
                  row.people.toLocaleString(),
                  row.matches.toLocaleString(),
                ],
                accentValueIndex: 2,
              }))}
            />
            <LeaderboardPanel
              title="Top Attendees by Matches"
              href="/admin/attendees"
              columns={["Name", "Events", "Dreams", "Matches"]}
              rows={attendeeLeaderboard.map((row) => ({
                id: row.id,
                name: row.name,
                subtitle: row.subtitle,
                values: [row.events, row.dreams, row.matches],
                accentValueIndex: 2,
              }))}
            />
          </div>
        </div>

        <div className="space-y-4">
          <SectionLabel>What The Network Is Asking For</SectionLabel>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <WordCloudPanel title="Most Popular Dreams" terms={dreamTerms} />
            <WordCloudPanel title="Most Popular Gives" terms={giveTerms} />
          </div>
        </div>

        <div className="space-y-4">
          <SectionLabel>Recent Activity</SectionLabel>
          <ActivityPanel
            activity={activityRows}
            isError={activityIsError}
            isLoading={activityLoading}
          />
        </div>
      </div>
    </div>
  );
}
