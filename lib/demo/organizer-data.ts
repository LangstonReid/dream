/**
 * Sample data for the organizer demo. Nothing here comes from the database,
 * and nothing in this file may import anything that reaches one (see
 * `mode.ts`). The shapes are the real ones, so the real dashboard renders them
 * unchanged. Times are relative to now so activity reads as recent.
 *
 * The demo runs five rooms for four made-up organizers: a founders summit, a
 * coliving network, a climate week and an alumni weekend, plus a draft. They
 * are deliberately large, so a visitor sees Dream at a scale bigger than their
 * own room. The people and their asks come from `rooms.ts`, where each Dream
 * is written with the Give that answers it, so every introduction is real.
 *
 * Only a created date is shown for an event, as everywhere else (FR-EVT-3).
 */

import type { EventActivityItem } from "@/app/api/events/[id]/activity/route";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import type { EventStats } from "@/app/api/events/[id]/stats/route";
import type { OrganizerActivityItem } from "@/app/api/events/activity/route";
import type { OrganizerEventStatsMap } from "@/app/api/events/organizer-stats/route";
import type { RunAllowance } from "@/lib/ai-matching/run-allowance";
import type { TriggeringLens } from "@/types/database";
import type {
  Attendee,
  Dream,
  Event,
  Give,
  Match,
  MatchStatus,
} from "@/types/entities";
import { DEMO_ORGANIZER_ID } from "./mode";
import { ALUMNI, CLIMATE, FOUNDERS, RESIDENTS, type RoomTheme } from "./rooms";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms: number): string => new Date(Date.now() - ms).toISOString();

export const DEMO_ORG_ID = "demo-organization";

export interface Roster {
  event: Event;
  attendees: Attendee[];
  dreams: Dream[];
  gives: Give[];
  matches: Match[];
  /** Job by attendee id, for the attendee detail and suggestion cards. */
  occupations: Record<string, string>;
  theme: RoomTheme;
}

function event(
  key: string,
  fields: Partial<Event> & Pick<Event, "name" | "status" | "createdAt">,
): Event {
  return {
    id: `demo-${key}`,
    tenantId: DEMO_ORG_ID,
    organizationId: DEMO_ORG_ID,
    organizerId: DEMO_ORGANIZER_ID,
    description: null,
    category: null,
    attendeeCap: null,
    hostName: "Priya Shah",
    senderName: "Priya Shah",
    replyTo: null,
    coverImageUrl: null,
    logoUrl: null,
    accentColor: "#363c83",
    closedAt: null,
    location: null,
    paymentCompleted: true,
    attendeeCount: 0,
    matchTimingPreference: null,
    suggestedGives: null,
    suggestedDreams: null,
    qualityCalibration: null,
    matchingMode: "ongoing",
    aiMatchSurfacingThreshold: 75,
    onboardingHeadline: null,
    ...fields,
  };
}

/** The first pairs in a room are its most common asks. */
const HOT = 6;

/**
 * Which pair a person's Dream (n = 0 or 1) comes from. Neighbours in the list
 * get different asks, so a page of the attendee table reads as many people.
 * A second Dream is one of the room's most common asks, and a second Give is
 * one of the rest, so what the room wants and offers is uneven, as in a real
 * room.
 */
const dreamPair = (i: number, n: number, size: number): number =>
  n === 0 ? i % size : (i * 5) % Math.min(HOT, size);
/** Which pair a person's Give comes from. 7 has no factor in common with any
 *  room size, so every Give is offered by somebody in a room this large. */
const givePair = (i: number, n: number, size: number): number =>
  n === 0 ? (i * 7 + 3) % size : HOT + (i % (size - HOT));

/** About one person in seventeen opened the invite and hasn't finished joining. */
const unfinished = (i: number): boolean => i % 17 === 5;

/** The attendee whose first Give answers pair `p`, picked by `k`. */
function makerFor(
  p: number,
  k: number,
  avoid: number,
  count: number,
  size: number,
): number {
  let first = 0;
  while (givePair(first, 0, size) !== p) first += 1;
  const slots = Math.max(1, Math.floor((count - first - 1) / size) + 1);
  // A few dream makers are asked again and again, as in a real room.
  const pick = Math.floor(slots * ((k * 0.6180339) % 1) ** 2.5);
  for (let step = 0; step < slots; step += 1) {
    const g = first + ((pick + step) % slots) * size;
    if (g !== avoid && g < count && !unfinished(g)) return g;
  }
  return first;
}

/** A full name for the i-th person. Names are distinct within a room (a test checks). */
function nameAt(theme: RoomTheme, i: number): [string, string] {
  const f = theme.firsts.length;
  const l = theme.lasts.length;
  return [theme.firsts[i % f], theme.lasts[(i + Math.floor(i / f) * 7) % l]];
}

const fill = (template: string, maker: string, catcher: string): string =>
  template.replaceAll("{m}", maker).replaceAll("{c}", catcher);

const firstName = (a: Attendee): string => a.name.split(" ")[0];

/**
 * How long ago the n-th introduction went out. Matching runs twice a week,
 * so introductions arrive in bursts a few hours after each run, and later
 * runs are bigger because more people have joined by then.
 */
function sentAgo(n: number, total: number, days: number): number {
  const runs = Math.max(1, Math.floor(days / 3.5));
  const run = Math.min(
    runs - 1,
    Math.floor(Math.sqrt((n + 0.5) / total) * runs),
  );
  const hours = ((n * 7919) % 100) / 100;
  return (0.3 + (runs - 1 - run) * 3.5 + hours * 0.8) * DAY;
}

/** Recent introductions are more often still waiting for an answer. */
function statusFor(n: number, closed: boolean, ageMs: number): MatchStatus {
  const slot = n % 20;
  if (slot === 19) return "declined";
  if (closed) return "unlocked";
  const fresh = ageMs < 1.5 * DAY;
  if (slot < (fresh ? 6 : 11)) return "unlocked";
  if (slot < (fresh ? 11 : 16)) return "accepted";
  return "notified";
}

function roster(
  ev: Event,
  theme: RoomTheme,
  count: number,
  matchCount: number,
  domain: string,
): Roster {
  const size = theme.pairs.length;
  const created = Date.parse(ev.createdAt);
  const ageDays = (Date.now() - created) / DAY;
  const closed = ev.status !== "active";
  const joinWindow = Math.max(1, ageDays - 1);
  const attendees: Attendee[] = [];
  const dreams: Dream[] = [];
  const gives: Give[] = [];
  const occupations: Record<string, string> = {};

  for (let i = 0; i < count; i += 1) {
    const [first, last] = nameAt(theme, i);
    const id = `${ev.id}-a${i}`;
    // Most people join in the first days after the invite goes out.
    const share = ((i * 7919) % count) / count;
    const joined = ago(Math.max(0.05, joinWindow * (1 - share * share)) * DAY);
    attendees.push({
      id,
      eventId: ev.id,
      tenantId: DEMO_ORG_ID,
      name: `${first} ${last}`,
      email: `${first}.${last}@${domain}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[^\x20-\x7e]/g, ""),
      photoUrl: null,
      notificationEmail: null,
      token: "demo",
      tokenExpiresAt: null,
      onboardingCompleted: !unfinished(i),
      onboardingCompletedAt: unfinished(i) ? null : joined,
      invitedAt: joined,
      createdAt: joined,
    });
    occupations[id] =
      i % 2 === 0
        ? theme.pairs[givePair(i, 0, size)].maker
        : theme.pairs[dreamPair(i, 0, size)].catcher;
    for (let n = 0; n < (unfinished(i) ? 0 : 2); n += 1) {
      const dp = theme.pairs[dreamPair(i, n, size)];
      const gp = theme.pairs[givePair(i, n, size)];
      dreams.push({
        id: `${id}-d${n}`,
        userId: null,
        attendeeId: id,
        eventId: ev.id,
        tenantId: DEMO_ORG_ID,
        description: dp.dream,
        category: dp.category,
        tags: [],
        createdAt: joined,
      });
      gives.push({
        id: `${id}-g${n}`,
        userId: null,
        attendeeId: id,
        eventId: ev.id,
        tenantId: DEMO_ORG_ID,
        description: gp.give,
        category: gp.category,
        tags: [],
        createdAt: joined,
      });
    }
  }

  const matchDays = Math.max(1, ageDays - 2);
  const matches: Match[] = [];
  for (let n = 0; n < matchCount; n += 1) {
    let r = (n * 37) % count;
    if (unfinished(r)) r = (r + 1) % count;
    const p = dreamPair(r, 0, size);
    const g = makerFor(p, n * 13, r, count, size);
    const maker = attendees[g];
    const catcher = attendees[r];
    const age = sentAgo(n, matchCount, matchDays);
    const status = statusFor(n, closed, age);
    const at = ago(age);
    const both = status === "unlocked";
    matches.push({
      id: `${ev.id}-m${n}`,
      eventId: ev.id,
      tenantId: DEMO_ORG_ID,
      userAId: null,
      userBId: null,
      attendeeAId: maker.id,
      attendeeBId: catcher.id,
      direction: "a_gives_b",
      status,
      createdAt: at,
      notifiedAt: at,
      respondedAt: status === "notified" ? null : at,
      unlockedAt: both ? at : null,
      acceptedByAAt: status === "notified" ? null : at,
      acceptedByBAt: both ? at : null,
      giveId: `${maker.id}-g0`,
      dreamId: `${catcher.id}-d0`,
      draftText: null,
      whySentence: fill(
        theme.pairs[p].why,
        firstName(maker),
        firstName(catcher),
      ),
      generatedEmailSubject: null,
      generatedEmailBody: null,
      outcomeNote: null,
      followupSentAt: null,
    });
  }
  matches.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    event: { ...ev, attendeeCount: attendees.length },
    attendees,
    dreams,
    gives,
    matches,
    occupations,
    theme,
  };
}

function build(): Record<string, Roster> {
  const founders = roster(
    event("founders", {
      name: "Atlas Founders Summit",
      status: "active",
      createdAt: ago(18 * DAY),
      location: "Lisbon",
      hostName: "Atlas Ventures",
      senderName: "Marta Alves, Atlas Ventures",
      description:
        "Three days for founders, operators and the people who back them, at the old tram depot by the river.",
      attendeeCap: 2500,
      suggestedGives: [
        {
          description:
            "I'll read your pitch deck line by line and tell you where I stopped paying attention.",
          category: "Get feedback",
        },
        {
          description: "Introductions to two seed investors in my sector.",
          category: "Raise money",
        },
        {
          description: "A spare desk in our Lisbon studio for a week.",
          category: "Find space",
        },
      ],
    }),
    FOUNDERS,
    1840,
    960,
    "atlas.example",
  );
  const residents = roster(
    event("residents", {
      name: "Northside Residents Network",
      status: "active",
      createdAt: ago(118 * DAY),
      location: "Brooklyn, seven houses",
      hostName: "Northside Living",
      senderName: "Northside Living",
      description:
        "Everyone who lives across our seven Brooklyn houses. Ask for what you need, offer what you know.",
      accentColor: "#0a8072",
      attendeeCap: 800,
    }),
    RESIDENTS,
    642,
    388,
    "northside.example",
  );
  const climate = roster(
    event("climate", {
      name: "Climate Builders Week",
      status: "active",
      createdAt: ago(26 * DAY),
      location: "Nairobi",
      hostName: "Greenline Network",
      senderName: "Wanjiru Kamau, Greenline Network",
      description:
        "A week of founders, funders, scientists and county officials building climate solutions across East Africa.",
      accentColor: "#2f6b3a",
      attendeeCap: 3500,
    }),
    CLIMATE,
    2960,
    1420,
    "greenline.example",
  );
  const alumni = roster(
    event("alumni", {
      name: "Westbridge Alumni Weekend",
      status: "archived",
      createdAt: ago(96 * DAY),
      closedAt: ago(71 * DAY),
      location: "Boston",
      hostName: "Westbridge Alumni Association",
      senderName: "Westbridge Alumni Association",
      description:
        "Reunion weekend for every class from 1985 to 2025, on the main quad.",
      accentColor: "#8a2b3a",
      attendeeCap: 1500,
    }),
    ALUMNI,
    1124,
    612,
    "westbridge.example",
  );
  const dinner = roster(
    event("dinner", {
      name: "Spring Founders Dinner",
      status: "draft",
      createdAt: ago(2 * DAY),
      location: "Lisbon",
      hostName: "Atlas Ventures",
      paymentCompleted: false,
    }),
    FOUNDERS,
    0,
    0,
    "atlas.example",
  );
  return Object.fromEntries(
    [founders, climate, residents, alumni, dinner].map((r) => [r.event.id, r]),
  );
}

/**
 * Built on demand, so the times stay relative to now. A build is kept for a
 * minute: the rooms hold thousands of people and a page asks for several
 * pieces of the same room at once.
 */
let cached: { at: number; data: Record<string, Roster> } | null = null;
export function demoOrganizerData(): Record<string, Roster> {
  const now = Date.now();
  if (!cached || now - cached.at > MINUTE) cached = { at: now, data: build() };
  return cached.data;
}

const connections = (r: Roster): number =>
  r.matches.filter((m) => m.status === "accepted" || m.status === "unlocked")
    .length;

const LENSES: TriggeringLens[] = [
  "direct_intent",
  "direct_intent",
  "outcome_acceleration",
  "indirect_intent",
  "semantic_expansion",
  "context",
];

/** How many suggestions wait for review in an open room. */
const WAITING = 18;

export function demoSuggestions(r: Roster): AISuggestion[] {
  if (r.event.status !== "active" || r.attendees.length === 0) return [];
  const size = r.theme.pairs.length;
  const count = r.attendees.length;
  const out: AISuggestion[] = [];
  for (let k = 0; k < WAITING; k += 1) {
    // The newest arrivals, who have not been introduced yet.
    let c = count - 1 - k * 7;
    if (unfinished(c)) c -= 1;
    const p = dreamPair(c, 0, size);
    const g = makerFor(p, k * 7 + 3, c, count, size);
    const maker = r.attendees[g];
    const catcher = r.attendees[c];
    const pair = r.theme.pairs[p];
    const score = 97 - Math.round(k * 1.7) - (k % 3);
    const why = fill(pair.why, firstName(maker), firstName(catcher));
    out.push({
      id: `${r.event.id}-s${k}`,
      dreamId: `${catcher.id}-d0`,
      giveId: `${maker.id}-g0`,
      helpfulnessScore: score,
      triggeringLens: LENSES[k % LENSES.length],
      oneLineExplanation: why,
      attendeeAId: maker.id,
      attendeeAName: maker.name,
      attendeeBId: catcher.id,
      attendeeBName: catcher.name,
      attendeeAGive: pair.give,
      attendeeBDream: pair.dream,
      attendeeAOccupation: r.occupations[maker.id] ?? "",
      attendeeBOccupation: r.occupations[catcher.id] ?? "",
      confidence: score / 100,
      reasoning: why,
      addedToReachMinimum: false,
      isMutual: k % 4 === 0,
      band: null,
    });
  }
  return out;
}

export function demoStats(r: Roster): EventStats {
  const made = connections(r);
  return {
    invitesSent: Math.round(r.attendees.length * 1.23),
    matchesCreated: r.matches.length,
    contactReveals: Math.round(made * 0.86),
    acceptances: made,
    pendingSuggestions: demoSuggestions(r).length,
    dreamsSubmitted: r.dreams.length,
    givesOffered: r.gives.length,
    connectionsMade: made,
    contactsUnlocked: Math.round(made * 0.86),
  };
}

export function demoOrganizerStats(
  all: Record<string, Roster>,
): OrganizerEventStatsMap {
  return Object.fromEntries(
    Object.values(all).map((r) => [
      r.event.id,
      {
        connectionsMade: connections(r),
        suggestionsWaiting: demoSuggestions(r).length,
      },
    ]),
  );
}

export function demoReadiness(r: Roster): RunAllowance {
  const open = r.event.status === "active";
  return {
    readyCount: r.attendees.length,
    requiredCount: 20,
    runsUsed: open ? 3 : 6,
    runsLeft: open ? 3 : 0,
    nextAvailableAt: null,
    canStart: open && r.attendees.length >= 20,
    refusal: null,
  };
}

/** What the room has been doing, newest first. */
const RECENT: Array<[string, number]> = [
  ["attendee.onboarding_completed", 2 * MINUTE],
  ["match.accepted", 6 * MINUTE],
  ["attendee.contact_copied", 11 * MINUTE],
  ["attendee.connected", 17 * MINUTE],
  ["attendee.onboarding_completed", 23 * MINUTE],
  ["attendee.match_opened", 31 * MINUTE],
  ["match.accepted", 44 * MINUTE],
  ["attendee.profile_updated", 58 * MINUTE],
  ["attendee.connected", 1.3 * HOUR],
  ["attendee.invite_clicked", 1.7 * HOUR],
  ["match.accepted", 2.2 * HOUR],
  ["attendee.onboarding_completed", 3 * HOUR],
  ["attendee.contact_copied", 4.1 * HOUR],
  ["attendee.connected", 5.5 * HOUR],
];

export function demoEventActivity(r: Roster): EventActivityItem[] {
  if (r.event.status !== "active" || r.attendees.length === 0) return [];
  const count = r.attendees.length;
  const created = (Date.now() - Date.parse(r.event.createdAt)) / DAY;
  const organizer = (
    id: string,
    action: string,
    age: number,
  ): EventActivityItem => ({
    id: `${r.event.id}-${id}`,
    action,
    metadata: action === "attendees.bulk_invited" ? { count } : {},
    createdAt: ago(age),
    actorName: "Priya Shah",
    actorEmail: null,
    actorKind: "organizer",
  });
  return [
    ...RECENT.map(([action, age], n) => {
      const who = r.attendees[(n * 211 + 17) % count];
      return {
        id: `${r.event.id}-r${n}`,
        action,
        metadata: {},
        createdAt: ago(age),
        actorName: who.name,
        actorEmail: who.email,
        actorKind: "attendee" as const,
      };
    }),
    organizer("invited", "attendees.bulk_invited", (created - 1) * DAY),
    organizer("created", "event.created", created * DAY),
  ];
}

export function demoOrganizerActivity(
  all: Record<string, Roster>,
): OrganizerActivityItem[] {
  return Object.values(all)
    .filter((r) => r.event.status === "active")
    .flatMap((r) =>
      demoEventActivity(r).map((a) => ({
        ...a,
        eventId: r.event.id,
        eventName: r.event.name,
      })),
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 24);
}
