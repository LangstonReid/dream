/**
 * Sample data for the organizer demo. Nothing here comes from the database,
 * and nothing in this file may import anything that reaches one (see
 * `mode.ts`). The shapes are the real ones, so the real dashboard renders them
 * unchanged. Times are relative to now so activity reads as recent.
 *
 * Only a created date is shown for an event, as everywhere else (FR-EVT-3).
 */

import type { EventActivityItem } from "@/app/api/events/[id]/activity/route";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import type { EventStats } from "@/app/api/events/[id]/stats/route";
import type { OrganizerActivityItem } from "@/app/api/events/activity/route";
import type { OrganizerEventStatsMap } from "@/app/api/events/organizer-stats/route";
import type { RunAllowance } from "@/lib/ai-matching/run-allowance";
import type { Attendee, Dream, Event, Give, Match } from "@/types/entities";
import { DEMO_ORGANIZER_ID } from "./mode";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ago = (ms: number): string => new Date(Date.now() - ms).toISOString();

export const DEMO_ORG_ID = "demo-organization";

const PEOPLE: Array<[string, string, string]> = [
  ["Sara", "Malik", "Product designer"],
  ["Jon", "Park", "Engineering lead"],
  ["Amira", "Haddad", "Seed investor"],
  ["Noor", "Siddiqui", "Community lead"],
  ["Elena", "Brandt", "Operations manager"],
  ["Daniel", "Osei", "Hospital technology advisor"],
  ["Mei", "Tan", "Enterprise sales lead"],
  ["Alex", "Rivera", "Founder"],
  ["Hiro", "Tanaka", "Growth marketer"],
  ["Lena", "Fischer", "Data scientist"],
  ["Omar", "Farouk", "Angel investor"],
  ["Priya", "Nair", "Chief of staff"],
  ["Tomas", "Novak", "Backend engineer"],
  ["Grace", "Okafor", "Fundraising adviser"],
  ["Ravi", "Menon", "Founder"],
  ["Chloe", "Martin", "Brand designer"],
  ["Yusuf", "Demir", "Recruiter"],
  ["Ines", "Costa", "Partnerships manager"],
  ["Felix", "Bauer", "Product manager"],
  ["Zara", "Khan", "Operator"],
  ["Mateo", "Silva", "Founder"],
  ["Hana", "Sato", "Researcher"],
  ["Ben", "Whitfield", "Mentor"],
  ["Leila", "Mansour", "Event producer"],
];

const DREAMS: Array<[string, string]> = [
  ["Raise a $500k seed round for a health product", "investors"],
  ["Find a product designer to review my onboarding", "feedback"],
  ["Hire a founding engineer with mobile experience", "hiring"],
  ["Meet three hospital buyers for a pilot", "customers"],
  ["Find a mentor who has sold a company", "mentor"],
  ["Find a volunteer coordinator for a monthly dinner", "help"],
  ["Learn enough SQL to answer my own questions", "learning"],
  ["Meet a distribution partner in Mexico", "partners"],
];
const GIVES: Array<[string, string]> = [
  ["Introductions to three seed investors in health", "intro"],
  ["A line-by-line teardown of your pitch deck", "feedback"],
  ["Refer two senior mobile engineers", "hiring"],
  ["Ten years selling software to hospital groups", "customers"],
  ["Monthly office hours on going to market", "mentor"],
  ["My kitchen and my time for a dinner of twelve", "help"],
  ["Three sessions teaching SQL from scratch", "learning"],
  ["A distribution channel across retail in Mexico", "partners"],
];

interface Roster {
  event: Event;
  attendees: Attendee[];
  dreams: Dream[];
  gives: Give[];
  matches: Match[];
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

function roster(
  ev: Event,
  range: [number, number],
  matchCount: number,
  matchAgeDays: number,
): Roster {
  const key = ev.id;
  const attendees: Attendee[] = [];
  const dreams: Dream[] = [];
  const gives: Give[] = [];
  for (let i = range[0]; i < range[1]; i += 1) {
    const [first, last] = PEOPLE[i];
    const id = `${key}-a${i}`;
    const ageDays = (Date.now() - Date.parse(ev.createdAt)) / DAY;
    const joined = ago(Math.max(1, ageDays - 1 - (i % 5)) * DAY);
    attendees.push({
      id,
      eventId: ev.id,
      tenantId: DEMO_ORG_ID,
      name: `${first} ${last}`,
      email: `${first}.${last}@example.com`.toLowerCase(),
      photoUrl: null,
      notificationEmail: null,
      token: "demo",
      tokenExpiresAt: null,
      onboardingCompleted: true,
      onboardingCompletedAt: joined,
      invitedAt: joined,
      createdAt: joined,
    });
    for (let n = 0; n < 2; n += 1) {
      const [dText, dCat] = DREAMS[(i + n * 3) % DREAMS.length];
      const [gText, gCat] = GIVES[(i + n * 5) % GIVES.length];
      dreams.push({
        id: `${id}-d${n}`,
        userId: null,
        attendeeId: id,
        eventId: ev.id,
        tenantId: DEMO_ORG_ID,
        description: dText,
        category: dCat,
        tags: [],
        createdAt: joined,
      });
      gives.push({
        id: `${id}-g${n}`,
        userId: null,
        attendeeId: id,
        eventId: ev.id,
        tenantId: DEMO_ORG_ID,
        description: gText,
        category: gCat,
        tags: [],
        createdAt: joined,
      });
    }
  }

  const matches: Match[] = [];
  const seen = new Set<string>();
  for (let n = 0; n < matchCount; n += 1) {
    const g = n % attendees.length;
    let r = (n * 3 + 1) % attendees.length;
    while (r === g || seen.has(`${g}:${r}`)) r = (r + 1) % attendees.length;
    seen.add(`${g}:${r}`);
    const at = ago((matchAgeDays - (n % 4)) * DAY);
    const unlocked = n % 3 !== 2;
    matches.push({
      id: `${key}-m${n}`,
      eventId: ev.id,
      tenantId: DEMO_ORG_ID,
      userAId: null,
      userBId: null,
      attendeeAId: attendees[g].id,
      attendeeBId: attendees[r].id,
      direction: "a_gives_b",
      status: unlocked ? "unlocked" : "accepted",
      createdAt: at,
      notifiedAt: at,
      respondedAt: at,
      unlockedAt: unlocked ? at : null,
      acceptedByAAt: at,
      acceptedByBAt: unlocked ? at : null,
      giveId: `${attendees[g].id}-g0`,
      dreamId: `${attendees[r].id}-d0`,
      draftText: null,
      whySentence: "Their offer lines up with what you asked for.",
      generatedEmailSubject: null,
      generatedEmailBody: null,
      outcomeNote: null,
      followupSentAt: null,
    });
  }
  return {
    event: { ...ev, attendeeCount: attendees.length },
    attendees,
    dreams,
    gives,
    matches,
  };
}

/** Built on each request, so the times stay relative to now. */
export function demoOrganizerData(): Record<string, Roster> {
  const founders = roster(
    event("founders", {
      name: "Founders Summit",
      status: "active",
      createdAt: ago(21 * DAY),
      location: "Lahore",
      description:
        "A day for early stage founders and the people who back them.",
      attendeeCap: 250,
      suggestedGives: [
        {
          description:
            "I can run a mock pitch with you and give honest feedback.",
          category: "feedback",
        },
        {
          description: "Intros to two seed investors who back health products.",
          category: "intro",
        },
        {
          description:
            "A spare desk in our studio for a day, any week this month.",
          category: "help",
        },
      ],
    }),
    [0, 22],
    7,
    8,
  );
  const builders = roster(
    event("builders", {
      name: "Community Builders Meetup",
      status: "archived",
      createdAt: ago(60 * DAY),
      closedAt: ago(40 * DAY),
      location: "Karachi",
      description: "Neighbours who run dinners, clubs and workshops.",
      accentColor: "#0a8072",
    }),
    [10, 22],
    9,
    45,
  );
  const mixer = roster(
    event("mixer", {
      name: "Autumn Mixer",
      status: "draft",
      createdAt: ago(9 * DAY),
      paymentCompleted: false,
    }),
    [0, 0],
    0,
    0,
  );
  return {
    [founders.event.id]: founders,
    [builders.event.id]: builders,
    [mixer.event.id]: mixer,
  };
}

const connections = (r: Roster): number =>
  r.matches.filter((m) => m.status === "accepted" || m.status === "unlocked")
    .length;

export function demoSuggestions(r: Roster): AISuggestion[] {
  if (r.event.status !== "active") return [];
  const pick = (i: number) => r.attendees[i];
  const dreamOf = (i: number) =>
    r.dreams.find((d) => d.attendeeId === pick(i).id)?.description ?? "";
  const giveOf = (i: number) =>
    r.gives.find((g) => g.attendeeId === pick(i).id)?.description ?? "";
  const occ = (i: number) =>
    PEOPLE[Number(pick(i).id.split("-a")[1])]?.[2] ?? "";
  const rows: Array<
    [number, number, number, AISuggestion["triggeringLens"], string]
  > = [
    [
      0,
      1,
      91,
      "direct_intent",
      "Sara needs a design review and Jon reviews designs for early stage products.",
    ],
    [
      2,
      7,
      88,
      "direct_intent",
      "Alex is raising a seed round and Amira invests in health products.",
    ],
    [
      4,
      3,
      79,
      "indirect_intent",
      "Noor runs community dinners and Elena has led volunteer teams.",
    ],
    [
      6,
      5,
      66,
      "semantic_expansion",
      "Daniel wants hospital introductions and Mei has sold into hospital groups.",
    ],
  ];
  return rows.map(([giver, receiver, score, lens, why], n) => ({
    id: `${r.event.id}-s${n}`,
    dreamId: `${pick(receiver).id}-d0`,
    giveId: `${pick(giver).id}-g0`,
    helpfulnessScore: score,
    triggeringLens: lens,
    oneLineExplanation: why,
    attendeeAId: pick(giver).id,
    attendeeAName: pick(giver).name,
    attendeeBId: pick(receiver).id,
    attendeeBName: pick(receiver).name,
    attendeeAGive: giveOf(giver),
    attendeeBDream: dreamOf(receiver),
    attendeeAOccupation: occ(giver),
    attendeeBOccupation: occ(receiver),
    confidence: score / 100,
    reasoning: why,
    addedToReachMinimum: false,
    isMutual: false,
    band: null,
  }));
}

export function demoStats(r: Roster): EventStats {
  const waiting = demoSuggestions(r).length;
  return {
    invitesSent: r.attendees.length + 4,
    matchesCreated: r.matches.length,
    contactReveals: Math.max(0, connections(r) - 2),
    acceptances: connections(r),
    pendingSuggestions: waiting,
    dreamsSubmitted: r.dreams.length,
    givesOffered: r.gives.length,
    connectionsMade: connections(r),
    contactsUnlocked: Math.max(0, connections(r) - 2),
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
    runsUsed: open ? 0 : 2,
    runsLeft: open ? 2 : 0,
    nextAvailableAt: null,
    canStart: open && r.attendees.length >= 20,
    refusal: null,
  };
}

export function demoEventActivity(r: Roster): EventActivityItem[] {
  if (r.event.status !== "active") return [];
  const attendee = (i: number) => r.attendees[i];
  const row = (
    id: string,
    action: string,
    age: number,
    who: Attendee | null,
  ): EventActivityItem => ({
    id: `${r.event.id}-${id}`,
    action,
    metadata:
      action === "attendees.bulk_invited" ? { count: r.attendees.length } : {},
    createdAt: ago(age),
    actorName: who ? who.name : "Priya Shah",
    actorEmail: who ? who.email : null,
    actorKind: who ? "attendee" : "organizer",
  });
  return [
    row("a1", "attendee.onboarding_completed", 12 * 60_000, attendee(3)),
    row("a2", "match.accepted", HOUR, attendee(0)),
    row("a3", "attendee.onboarding_completed", 3 * HOUR, attendee(5)),
    row("a4", "match.accepted", 5 * HOUR, attendee(2)),
    row("a5", "attendee.onboarding_completed", 8 * HOUR, attendee(6)),
    row("a6", "attendees.bulk_invited", 19 * DAY, null),
    row("a7", "event.created", 20 * DAY, null),
  ];
}

export function demoOrganizerActivity(
  all: Record<string, Roster>,
): OrganizerActivityItem[] {
  const open = Object.values(all).find((r) => r.event.status === "active");
  if (!open) return [];
  return demoEventActivity(open).map((a) => ({
    ...a,
    eventId: open.event.id,
    eventName: open.event.name,
  }));
}
