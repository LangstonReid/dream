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
      name: "Founders Summit",
      organizerName: "Priya Shah",
      createdAt: ago(21 * DAY),
      location: "Lahore",
      logoUrl: null,
      description:
        "A day for early stage founders and the people who back them.",
      replyTo: null,
      joinedAt: ago(9 * DAY),
      onboarded: true,
      status: "matching",
      counts: { dreams: 3, gives: 3, matches: 5 },
    },
    {
      id: "demo-event-builders",
      attendeeId: "demo-attendee-2",
      name: "Community Builders Meetup",
      organizerName: "Marcus Lee",
      createdAt: ago(60 * DAY),
      location: "Karachi",
      logoUrl: null,
      description: null,
      replyTo: null,
      joinedAt: ago(45 * DAY),
      onboarded: true,
      status: "closed",
      counts: { dreams: 2, gives: 2, matches: 2 },
    },
  ];

  const matches: HomeMatch[] = [
    {
      id: "demo-match-1",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      otherName: "Sara Malik",
      otherPhotoUrl: null,
      otherOccupation: "Product designer",
      status: "pending",
      acceptedByMe: false,
      acceptedByThem: true,
      unread: 0,
      createdAt: ago(5 * HOUR),
      reason: "accept",
    },
    {
      id: "demo-match-2",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      otherName: "Daniel Osei",
      otherPhotoUrl: null,
      otherOccupation: "Hospital technology advisor",
      status: "unlocked",
      acceptedByMe: true,
      acceptedByThem: true,
      unread: 2,
      createdAt: ago(1 * DAY),
      reason: "reply",
    },
    {
      id: "demo-match-3",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      otherName: "Jon Park",
      otherPhotoUrl: null,
      otherOccupation: "Engineering lead",
      status: "pending",
      acceptedByMe: false,
      acceptedByThem: false,
      unread: 0,
      createdAt: ago(2 * DAY),
      reason: "accept",
    },
    {
      id: "demo-match-4",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      otherName: "Amira Haddad",
      otherPhotoUrl: null,
      otherOccupation: "Seed investor",
      status: "unlocked",
      acceptedByMe: true,
      acceptedByThem: true,
      unread: 0,
      createdAt: ago(3 * DAY),
      reason: "introduced",
    },
    {
      id: "demo-match-5",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      otherName: "Noor Siddiqui",
      otherPhotoUrl: null,
      otherOccupation: "Community lead",
      status: "pending",
      acceptedByMe: true,
      acceptedByThem: false,
      unread: 0,
      createdAt: ago(4 * DAY),
      reason: "introduced",
    },
    {
      id: "demo-match-6",
      eventId: "demo-event-builders",
      eventName: "Community Builders Meetup",
      otherName: "Elena Brandt",
      otherPhotoUrl: null,
      otherOccupation: "Operations manager",
      status: "unlocked",
      acceptedByMe: true,
      acceptedByThem: true,
      unread: 0,
      createdAt: ago(40 * DAY),
      reason: "introduced",
    },
  ];

  const entries: HomeEntry[] = [
    {
      id: "demo-entry-1",
      kind: "dream",
      description:
        "I'm raising $500k for a hospital scheduling tool and want to meet angels who back health products.",
      category: "Raise money",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-entry-2",
      kind: "dream",
      description:
        "I want a product designer to review my onboarding screens and tell me what is confusing.",
      category: "Get feedback",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-entry-3",
      kind: "give",
      description:
        "I can introduce you to three hospital system CIOs. I have worked in health technology for ten years.",
      category: "Make introductions",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-entry-4",
      kind: "give",
      description:
        "I can walk a first-time founder through a seed round, from the first deck to the signed terms.",
      category: "Share what I know",
      eventId: "demo-event-founders",
      eventName: "Founders Summit",
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-entry-5",
      kind: "dream",
      description:
        "I'd like to find a volunteer coordinator for a monthly community dinner.",
      category: "Find help",
      eventId: "demo-event-builders",
      eventName: "Community Builders Meetup",
      createdAt: ago(45 * DAY),
    },
    {
      id: "demo-entry-6",
      kind: "give",
      description:
        "I can lend my kitchen and my time to host a dinner for up to twelve people.",
      category: "Share space",
      eventId: "demo-event-builders",
      eventName: "Community Builders Meetup",
      createdAt: ago(45 * DAY),
    },
  ];

  const activity: HomeActivity[] = [
    {
      id: "demo-activity-1",
      kind: "replied",
      eventName: "Founders Summit",
      organizerName: "Priya Shah",
      otherFirstName: "Daniel",
      createdAt: ago(2 * HOUR),
    },
    {
      id: "demo-activity-2",
      kind: "matched",
      eventName: "Founders Summit",
      organizerName: "Priya Shah",
      otherFirstName: "Sara",
      createdAt: ago(5 * HOUR),
    },
    {
      id: "demo-activity-3",
      kind: "introduced",
      eventName: "Founders Summit",
      organizerName: "Priya Shah",
      otherFirstName: "Amira",
      createdAt: ago(3 * DAY),
    },
    {
      id: "demo-activity-4",
      kind: "joined",
      eventName: "Founders Summit",
      organizerName: "Priya Shah",
      otherFirstName: null,
      createdAt: ago(9 * DAY),
    },
    {
      id: "demo-activity-5",
      kind: "invited",
      eventName: "Founders Summit",
      organizerName: "Priya Shah",
      otherFirstName: null,
      createdAt: ago(9 * DAY + 2 * HOUR),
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
