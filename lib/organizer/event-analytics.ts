/**
 * The numbers behind an event's Analytics page.
 *
 * Pure functions over the rows the page already loads, so the figures can be
 * tested without rendering anything. A deleted match counts for nothing, and a
 * figure we cannot derive from stored data is left out rather than guessed.
 */

import type { Attendee, Dream, Give, Match } from "@/types/entities";
import { type MatchRole, type ScoreTier, scoreTier } from "./vocabulary";

const DAY_MS = 86_400_000;

/** A match is a connection once someone has accepted it. */
const CONNECTED_STATUSES = new Set<string>(["accepted", "unlocked"]);

const liveMatches = (matches: Match[]): Match[] =>
  matches.filter((match) => match.status !== "deleted");

const attendeeIdsOf = (match: Match): string[] =>
  [match.attendeeAId, match.attendeeBId].filter((id): id is string =>
    Boolean(id),
  );

// ─── Funnel ────────────────────────────────────────────────────────────────────

export interface FunnelStage {
  label: string;
  count: number;
}

/** Everyone invited, then each step further into the product. */
export function buildFunnel(
  attendees: Attendee[],
  matches: Match[],
): FunnelStage[] {
  const matched = new Set<string>();
  const connected = new Set<string>();
  for (const match of liveMatches(matches)) {
    for (const id of attendeeIdsOf(match)) {
      matched.add(id);
      if (CONNECTED_STATUSES.has(match.status)) connected.add(id);
    }
  }
  const inEvent = (id: Set<string>) =>
    attendees.filter((attendee) => id.has(attendee.id)).length;

  return [
    { label: "Invited", count: attendees.length },
    {
      label: "Profile complete",
      count: attendees.filter((a) => a.onboardingCompleted).length,
    },
    { label: "Matched at least once", count: inEvent(matched) },
    { label: "Connected", count: inEvent(connected) },
  ];
}

// ─── Matches over time ─────────────────────────────────────────────────────────

export type SeriesRange = "7" | "30" | "all";
export type SeriesMode = "cumulative" | "daily";

export interface SeriesPoint {
  /** UTC calendar day, `YYYY-MM-DD`. */
  day: string;
  count: number;
}

const dayKey = (date: Date): string => date.toISOString().slice(0, 10);

/** One point per day ending today. `all` runs from the first match, 7 to 365 days. */
export function matchSeries(
  matches: Match[],
  range: SeriesRange,
  mode: SeriesMode,
  now: Date = new Date(),
): SeriesPoint[] {
  const live = liveMatches(matches);
  const perDay = new Map<string, number>();
  for (const match of live) {
    const key = match.createdAt.slice(0, 10);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  let days: number;
  if (range === "all") {
    const first = Math.min(...live.map((m) => Date.parse(m.createdAt)));
    days = Number.isFinite(first)
      ? Math.min(
          365,
          Math.max(7, Math.ceil((now.getTime() - first) / DAY_MS) + 1),
        )
      : 7;
  } else {
    days = Number(range);
  }

  let running = 0;
  const points: SeriesPoint[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = dayKey(new Date(now.getTime() - i * DAY_MS));
    const count = perDay.get(day) ?? 0;
    running += count;
    points.push({ day, count: mode === "daily" ? count : running });
  }
  // Cumulative counts include matches made before the window opened.
  if (mode === "cumulative" && points.length > 0) {
    const before = live.filter((m) => m.createdAt.slice(0, 10) < points[0].day);
    for (const point of points) point.count += before.length;
  }
  return points;
}

// ─── Match quality ─────────────────────────────────────────────────────────────

export function tierCounts(
  scores: number[],
): Array<{ tier: ScoreTier; count: number }> {
  const counts: Record<ScoreTier, number> = {
    excellent: 0,
    strong: 0,
    fair: 0,
    weak: 0,
  };
  for (const score of scores) counts[scoreTier(score)] += 1;
  return (Object.keys(counts) as ScoreTier[]).map((tier) => ({
    tier,
    count: counts[tier],
  }));
}

// ─── Most connected ────────────────────────────────────────────────────────────

export interface ConnectedPerson {
  attendee: Attendee;
  matches: number;
  connections: number;
  /** Which side they are on more often. Null when no match records a side. */
  role: MatchRole | null;
}

/**
 * The attendees in the most matches. A person's role comes from whose give or
 * dream each match was made from, so matches without either are not counted
 * toward it.
 */
export function mostConnected(
  attendees: Attendee[],
  matches: Match[],
  dreams: Dream[],
  gives: Give[],
  limit = 3,
): ConnectedPerson[] {
  const giveOwner = new Map(gives.map((g) => [g.id, g.attendeeId]));
  const dreamOwner = new Map(dreams.map((d) => [d.id, d.attendeeId]));
  const tally = new Map<
    string,
    { matches: number; connections: number; maker: number; catcher: number }
  >();
  const row = (id: string) => {
    let entry = tally.get(id);
    if (!entry) {
      entry = { matches: 0, connections: 0, maker: 0, catcher: 0 };
      tally.set(id, entry);
    }
    return entry;
  };

  for (const match of liveMatches(matches)) {
    for (const id of attendeeIdsOf(match)) {
      const entry = row(id);
      entry.matches += 1;
      if (CONNECTED_STATUSES.has(match.status)) entry.connections += 1;
    }
    const maker = match.giveId ? giveOwner.get(match.giveId) : null;
    const catcher = match.dreamId ? dreamOwner.get(match.dreamId) : null;
    if (maker) row(maker).maker += 1;
    if (catcher) row(catcher).catcher += 1;
  }

  return attendees
    .filter((attendee) => tally.has(attendee.id))
    .map((attendee) => {
      const entry = tally.get(attendee.id);
      const maker = entry?.maker ?? 0;
      const catcher = entry?.catcher ?? 0;
      return {
        attendee,
        matches: entry?.matches ?? 0,
        connections: entry?.connections ?? 0,
        role:
          maker === 0 && catcher === 0
            ? null
            : maker >= catcher
              ? ("maker" as const)
              : ("catcher" as const),
      };
    })
    .sort(
      (a, b) =>
        b.matches - a.matches ||
        b.connections - a.connections ||
        a.attendee.name.localeCompare(b.attendee.name),
    )
    .slice(0, limit);
}
