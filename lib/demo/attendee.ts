/**
 * Sample data for the read-only attendee demo (`/demo/attendee`).
 *
 * Nothing here comes from the database and nothing the demo does is saved.
 * The shapes are the real Home types, so the real Home components render it
 * unchanged. Times are relative to now so the activity log reads as recent.
 */

import type { Person } from "@/lib/auth/person";
import type {
  HomeActivity,
  HomeData,
  HomeEntry,
  HomeEvent,
  HomeMatch,
} from "@/lib/services/home.service";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function ago(ms: number): string {
  return new Date(Date.now() - ms).toISOString();
}

export function demoAttendeeHome(): HomeData {
  const person: Person = {
    id: "demo-person",
    auth_user_id: null,
    avatar_url: null,
    created_at: ago(9 * DAY),
    display_name: "Alex Rivera",
    email: "alex@example.com",
    first_event_id: "demo-event-founders",
    home_intro_seen_at: ago(8 * DAY),
    last_event_id: "demo-event-founders",
    password_set_at: ago(8 * DAY),
    phone: null,
    updated_at: ago(HOUR),
  };

  const events: HomeEvent[] = [
    {
      id: "demo-event-founders",
      attendeeId: "demo-attendee-1",
      name: "Atlas Founders Summit",
      organizerName: "Atlas Ventures",
      createdAt: ago(18 * DAY),
      location: "Lisbon",
      logoUrl: null,
      description:
        "Three days for founders, operators and the people who back them, at the old tram depot by the river.",
      replyTo: null,
      joinedAt: ago(9 * DAY),
      onboarded: true,
      status: "matching",
      counts: { dreams: 2, gives: 2, matches: 5 },
    },
    {
      id: "demo-event-residents",
      attendeeId: "demo-attendee-2",
      name: "Northside Residents Network",
      organizerName: "Northside Living",
      createdAt: ago(118 * DAY),
      location: "Brooklyn, seven houses",
      logoUrl: null,
      description:
        "Everyone who lives across our seven Brooklyn houses. Ask for what you need, offer what you know.",
      replyTo: null,
      joinedAt: ago(64 * DAY),
      onboarded: true,
      status: "matching",
      counts: { dreams: 1, gives: 1, matches: 1 },
    },
    {
      id: "demo-event-alumni",
      attendeeId: "demo-attendee-3",
      name: "Westbridge Alumni Weekend",
      organizerName: "Westbridge Alumni Association",
      createdAt: ago(96 * DAY),
      location: "Boston",
      logoUrl: null,
      description: null,
      replyTo: null,
      joinedAt: ago(90 * DAY),
      onboarded: true,
      status: "closed",
      counts: { dreams: 1, gives: 1, matches: 1 },
    },
  ];

  const match = (
    n: number,
    eventId: string,
    eventName: string,
    otherName: string,
    otherOccupation: string,
    status: HomeMatch["status"],
    acceptedByMe: boolean,
    acceptedByThem: boolean,
    unread: number,
    age: number,
    reason: HomeMatch["reason"],
  ): HomeMatch => ({
    id: `demo-match-${n}`,
    eventId,
    eventName,
    otherName,
    otherPhotoUrl: null,
    otherOccupation,
    status,
    acceptedByMe,
    acceptedByThem,
    unread,
    createdAt: ago(age),
    reason,
  });
  const atlas = ["demo-event-founders", "Atlas Founders Summit"] as const;
  const matches: HomeMatch[] = [
    match(
      1,
      ...atlas,
      "Grace Okafor",
      "Former VP of sales, health tech",
      "pending",
      false,
      true,
      0,
      3 * HOUR,
      "accept",
    ),
    match(
      2,
      ...atlas,
      "Kwame Mensah",
      "Angel investor",
      "unlocked",
      true,
      true,
      2,
      1 * DAY,
      "reply",
    ),
    match(
      3,
      ...atlas,
      "Ines Costa",
      "Design director",
      "pending",
      false,
      false,
      0,
      2 * DAY,
      "accept",
    ),
    match(
      4,
      ...atlas,
      "Henrik Larsen",
      "Startup lawyer",
      "unlocked",
      true,
      true,
      0,
      3 * DAY,
      "introduced",
    ),
    match(
      5,
      ...atlas,
      "Nadia Rahman",
      "Fractional CFO",
      "pending",
      true,
      false,
      0,
      4 * DAY,
      "introduced",
    ),
    match(
      6,
      "demo-event-residents",
      "Northside Residents Network",
      "Diego Ortiz",
      "Chef",
      "unlocked",
      true,
      true,
      0,
      21 * DAY,
      "introduced",
    ),
    match(
      7,
      "demo-event-alumni",
      "Westbridge Alumni Weekend",
      "Clara Hansen",
      "Product manager",
      "unlocked",
      true,
      true,
      0,
      80 * DAY,
      "introduced",
    ),
  ];

  const entry = (
    n: number,
    kind: HomeEntry["kind"],
    description: string,
    category: string,
    eventId: string,
    eventName: string,
    age: number,
  ): HomeEntry => ({
    id: `demo-entry-${n}`,
    kind,
    description,
    category,
    eventId,
    eventName,
    createdAt: ago(age),
  });
  const entries: HomeEntry[] = [
    entry(
      1,
      "dream",
      "I want three hospital buyers to pilot our nurse scheduling tool this spring.",
      "Find customers",
      ...atlas,
      9 * DAY,
    ),
    entry(
      2,
      "dream",
      "I'm raising a $1.2M seed and want to meet angels who back health products.",
      "Raise money",
      ...atlas,
      9 * DAY,
    ),
    entry(
      3,
      "give",
      "I can walk a first-time founder through a seed round, from the first deck to the signed terms.",
      "Get advice",
      ...atlas,
      9 * DAY,
    ),
    entry(
      4,
      "give",
      "I'll test your app's onboarding with ten nurses from my pilot list.",
      "Get feedback",
      ...atlas,
      9 * DAY,
    ),
    entry(
      5,
      "dream",
      "I'd like someone to teach me to cook three weeknight meals.",
      "Learn",
      "demo-event-residents",
      "Northside Residents Network",
      64 * DAY,
    ),
    entry(
      6,
      "give",
      "I'll help anyone in the house set up a simple budget for their side project.",
      "Get advice",
      "demo-event-residents",
      "Northside Residents Network",
      64 * DAY,
    ),
    entry(
      7,
      "dream",
      "I want to talk to an alum who moved from engineering into product.",
      "Change careers",
      "demo-event-alumni",
      "Westbridge Alumni Weekend",
      90 * DAY,
    ),
    entry(
      8,
      "give",
      "I'll mentor one current student who wants to start a company.",
      "Find a mentor",
      "demo-event-alumni",
      "Westbridge Alumni Weekend",
      90 * DAY,
    ),
  ];

  const activity: HomeActivity[] = [
    {
      id: "demo-activity-1",
      kind: "replied",
      eventName: "Atlas Founders Summit",
      organizerName: "Atlas Ventures",
      otherFirstName: "Kwame",
      createdAt: ago(40 * 60_000),
    },
    {
      id: "demo-activity-2",
      kind: "matched",
      eventName: "Atlas Founders Summit",
      organizerName: "Atlas Ventures",
      otherFirstName: "Grace",
      createdAt: ago(3 * HOUR),
    },
    {
      id: "demo-activity-3",
      kind: "introduced",
      eventName: "Atlas Founders Summit",
      organizerName: "Atlas Ventures",
      otherFirstName: "Henrik",
      createdAt: ago(3 * DAY),
    },
    {
      id: "demo-activity-4",
      kind: "joined",
      eventName: "Atlas Founders Summit",
      organizerName: "Atlas Ventures",
      otherFirstName: null,
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-activity-5",
      kind: "introduced",
      eventName: "Northside Residents Network",
      organizerName: "Northside Living",
      otherFirstName: "Diego",
      createdAt: ago(21 * DAY),
    },
  ];

  const dreams = entries.filter((e) => e.kind === "dream").length;
  return {
    person,
    firstName: "Alex",
    events,
    matches,
    waiting: matches.filter((m) => m.reason !== "introduced"),
    activity,
    entries,
    totals: { dreams, gives: entries.length - dreams, events: events.length },
    firstEvent: { id: events[0].id, name: events[0].name },
    latestEvent: { id: events[0].id, name: events[0].name },
  };
}
