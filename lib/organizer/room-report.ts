/**
 * The numbers behind the Analytics page, written as answers to the questions
 * an organizer reports on: did people get introduced, what does the room want
 * and offer, is it still active, and who is making it happen.
 *
 * Pure functions over rows the page already loads. A deleted match counts for
 * nothing, and anything we cannot derive from stored data is left out rather
 * than guessed (there is no "got help" figure, because nothing records it).
 */

import type { Attendee, Dream, Give, Match } from "@/types/entities";

const DAY_MS = 86_400_000;

const live = (matches: Match[]): Match[] =>
  matches.filter((m) => m.status !== "deleted");

/** Someone said yes. */
const ACCEPTED = new Set(["accepted", "unlocked"]);

const sidesOf = (m: Match): string[] =>
  [m.attendeeAId, m.attendeeBId].filter((id): id is string => Boolean(id));

// ─── Headline ─────────────────────────────────────────────────────────────

export interface RoomSummary {
  joined: number;
  /** Finished joining: shared their Dreams and Gives. */
  shared: number;
  /** People in at least one introduction. */
  introduced: number;
  /** People in at least one introduction someone accepted. */
  connected: number;
  introductions: number;
  /** Introductions at least one person accepted. */
  accepted: number;
  /** Introductions both people accepted, so contact details are shared. */
  bothAccepted: number;
  declined: number;
  /** Accepted out of every introduction someone has answered, 0 to 1. */
  acceptanceRate: number | null;
  dreams: number;
  gives: number;
}

export function roomSummary(
  attendees: Attendee[],
  matches: Match[],
  dreams: Dream[],
  gives: Give[],
): RoomSummary {
  const ids = new Set(attendees.map((a) => a.id));
  const introduced = new Set<string>();
  const connected = new Set<string>();
  let accepted = 0;
  let bothAccepted = 0;
  let declined = 0;
  const rows = live(matches);
  for (const m of rows) {
    const yes = ACCEPTED.has(m.status);
    if (yes) accepted += 1;
    if (m.status === "unlocked") bothAccepted += 1;
    if (m.status === "declined") declined += 1;
    for (const id of sidesOf(m)) {
      if (!ids.has(id)) continue;
      introduced.add(id);
      if (yes) connected.add(id);
    }
  }
  const answered = accepted + declined;
  return {
    joined: attendees.length,
    shared: attendees.filter((a) => a.onboardingCompleted).length,
    introduced: introduced.size,
    connected: connected.size,
    introductions: rows.length,
    accepted,
    bothAccepted,
    declined,
    acceptanceRate: answered > 0 ? accepted / answered : null,
    dreams: dreams.length,
    gives: gives.length,
  };
}

// ─── Wants and offers ─────────────────────────────────────────────────────

export interface CategoryBalance {
  category: string;
  dreams: number;
  gives: number;
}

/** Sentence case for a stored category, whether "raise_money" or "Raise money". */
export function categoryLabel(raw: string | null | undefined): string {
  const text = (raw ?? "").replace(/[_-]+/g, " ").trim();
  if (!text) return "Other";
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

/**
 * Dreams and Gives per category, biggest first. Past `limit` categories the
 * rest fold into "Other" so the chart stays readable.
 */
export function wantsAndOffers(
  dreams: Dream[],
  gives: Give[],
  limit = 10,
): CategoryBalance[] {
  const map = new Map<string, CategoryBalance>();
  const row = (raw: string | null | undefined) => {
    const category = categoryLabel(raw);
    let entry = map.get(category);
    if (!entry) {
      entry = { category, dreams: 0, gives: 0 };
      map.set(category, entry);
    }
    return entry;
  };
  for (const d of dreams) row(d.category).dreams += 1;
  for (const g of gives) row(g.category).gives += 1;
  const all = [...map.values()].sort(
    (a, b) => b.dreams + b.gives - (a.dreams + a.gives),
  );
  if (all.length <= limit) return all;
  const kept = all.filter((c) => c.category !== "Other").slice(0, limit - 1);
  const rest = all.filter((c) => !kept.includes(c));
  return [
    ...kept,
    {
      category: "Other",
      dreams: rest.reduce((n, c) => n + c.dreams, 0),
      gives: rest.reduce((n, c) => n + c.gives, 0),
    },
  ];
}

/** The category asked for most beyond what's offered, and the reverse. */
export function biggestGaps(rows: CategoryBalance[]): {
  short: CategoryBalance | null;
  surplus: CategoryBalance | null;
} {
  const named = rows.filter((r) => r.category !== "Other");
  const byGap = [...named].sort(
    (a, b) => b.dreams - b.gives - (a.dreams - a.gives),
  );
  const short = byGap[0] && byGap[0].dreams > byGap[0].gives ? byGap[0] : null;
  const last = byGap[byGap.length - 1];
  const surplus = last && last.gives > last.dreams ? last : null;
  return { short, surplus };
}

// ─── What people are asking for ───────────────────────────────────────────

export interface Ask {
  category: string;
  count: number;
  /** One real Dream from the category, the one shared most often. */
  quote: string;
  /** First name and last initial of someone who wrote it. */
  by: string;
}

export const shortName = (name: string): string => {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last.charAt(0)}.` : (first ?? "");
};

export function topAsks(
  dreams: Dream[],
  attendees: Attendee[],
  limit = 3,
): Ask[] {
  const names = new Map(attendees.map((a) => [a.id, a.name]));
  const byCategory = new Map<string, Dream[]>();
  for (const d of dreams) {
    const key = categoryLabel(d.category);
    const list = byCategory.get(key) ?? [];
    list.push(d);
    byCategory.set(key, list);
  }
  return [...byCategory.entries()]
    .filter(([category]) => category !== "Other")
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, limit)
    .map(([category, list]) => {
      const counts = new Map<string, number>();
      for (const d of list)
        counts.set(d.description, (counts.get(d.description) ?? 0) + 1);
      const quote =
        [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const author = list.find((d) => d.description === quote);
      return {
        category,
        count: list.length,
        quote,
        by: shortName(names.get(author?.attendeeId ?? "") ?? ""),
      };
    });
}

// ─── Activity over time ───────────────────────────────────────────────────

export interface ActivityBucket {
  /** UTC day the bucket starts, YYYY-MM-DD. */
  start: string;
  introductions: number;
  accepted: number;
}

export interface ActivitySeries {
  unit: "day" | "week";
  buckets: ActivityBucket[];
}

const dayKey = (t: number): string => new Date(t).toISOString().slice(0, 10);

/**
 * Introductions per day for a young room (35 days or less since the first
 * one), per week after that, up to 26 weeks.
 */
export function activitySeries(
  matches: Match[],
  now: Date = new Date(),
): ActivitySeries {
  const rows = live(matches);
  const today = Date.parse(dayKey(now.getTime()));
  const first = Math.min(...rows.map((m) => Date.parse(m.createdAt)));
  const span = Number.isFinite(first)
    ? Math.ceil((now.getTime() - first) / DAY_MS) + 1
    : 14;
  const unit = span <= 35 ? "day" : "week";
  const size = unit === "day" ? DAY_MS : 7 * DAY_MS;
  const count =
    unit === "day"
      ? Math.max(14, span)
      : Math.min(26, Math.max(8, Math.ceil(span / 7)));
  const start = today - (count - 1) * size;
  const buckets: ActivityBucket[] = Array.from({ length: count }, (_, i) => ({
    start: dayKey(start + i * size),
    introductions: 0,
    accepted: 0,
  }));
  for (const m of rows) {
    const at = Date.parse(m.createdAt);
    const i = Math.floor((at - start) / size);
    if (i < 0 || i >= count) continue;
    buckets[i].introductions += 1;
    if (ACCEPTED.has(m.status)) buckets[i].accepted += 1;
  }
  return { unit, buckets };
}

/** This period against the one before, e.g. the last 7 days against the 7 before. */
export function recentChange(
  matches: Match[],
  days = 7,
  now: Date = new Date(),
): { current: number; previous: number } {
  const end = now.getTime();
  let current = 0;
  let previous = 0;
  for (const m of live(matches)) {
    const age = end - Date.parse(m.createdAt);
    if (age < 0) continue;
    if (age < days * DAY_MS) current += 1;
    else if (age < 2 * days * DAY_MS) previous += 1;
  }
  return { current, previous };
}

// ─── People ───────────────────────────────────────────────────────────────

export interface Helper {
  attendee: Attendee;
  /** Introductions made from this person's Gives that someone accepted. */
  helped: number;
}

/** Dream makers whose Gives led to the most accepted introductions. */
export function topHelpers(
  attendees: Attendee[],
  matches: Match[],
  gives: Give[],
  limit = 5,
): Helper[] {
  const owner = new Map(gives.map((g) => [g.id, g.attendeeId]));
  const tally = new Map<string, number>();
  for (const m of live(matches)) {
    if (!ACCEPTED.has(m.status) || !m.giveId) continue;
    const id = owner.get(m.giveId);
    if (id) tally.set(id, (tally.get(id) ?? 0) + 1);
  }
  const byId = new Map(attendees.map((a) => [a.id, a]));
  return [...tally.entries()]
    .map(([id, helped]) => ({ attendee: byId.get(id), helped }))
    .filter((h): h is Helper => Boolean(h.attendee))
    .sort(
      (a, b) =>
        b.helped - a.helped || a.attendee.name.localeCompare(b.attendee.name),
    )
    .slice(0, limit);
}

/**
 * People who finished joining more than `days` days ago and have no
 * introduction yet: the list to look at first.
 */
export function waitingForIntro(
  attendees: Attendee[],
  matches: Match[],
  days = 3,
  now: Date = new Date(),
): Attendee[] {
  const introduced = new Set(live(matches).flatMap(sidesOf));
  const cutoff = now.getTime() - days * DAY_MS;
  return attendees
    .filter(
      (a) =>
        a.onboardingCompleted &&
        !introduced.has(a.id) &&
        Date.parse(a.onboardingCompletedAt ?? a.createdAt) < cutoff,
    )
    .sort(
      (a, b) =>
        Date.parse(a.onboardingCompletedAt ?? a.createdAt) -
        Date.parse(b.onboardingCompletedAt ?? b.createdAt),
    );
}
