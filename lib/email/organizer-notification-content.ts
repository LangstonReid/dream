/**
 * The words and links of each organizer notification, as plain data. Kept apart
 * from sending so they can be tested and so the template stays one place.
 */

import { organizerEmails as copy } from "@/lib/copy/organizer-emails";

import { APP_URL } from "./_brand";
import type { OrganizerNotificationContent } from "./send-organizer-notification";

const eventUrl = (eventId: string, page = "") =>
  `${APP_URL}/dashboard/events/${eventId}${page}`;

export function onboardingContent(args: {
  eventId: string;
  eventName: string;
  attendeeName: string;
}): OrganizerNotificationContent {
  return {
    subject: copy.onboarding.subject(args.attendeeName, args.eventName),
    preheader: copy.onboarding.preheader(args.attendeeName),
    heading: copy.onboarding.heading,
    paragraphs: [copy.onboarding.body(args.attendeeName, args.eventName)],
    ctaLabel: copy.onboarding.cta,
    ctaUrl: eventUrl(args.eventId, "/members"),
  };
}

export function acceptedContent(args: {
  eventId: string;
  eventName: string;
  accepterName: string;
  otherName: string;
  bothAccepted: boolean;
}): OrganizerNotificationContent {
  return {
    subject: copy.accepted.subject(args.eventName),
    preheader: copy.accepted.preheader(args.accepterName),
    heading: copy.accepted.heading,
    paragraphs: [
      copy.accepted.body(args.accepterName, args.otherName, args.eventName),
      args.bothAccepted
        ? copy.accepted.bothAccepted
        : copy.accepted.waitingOnOther(args.otherName),
    ],
    ctaLabel: copy.accepted.cta,
    ctaUrl: eventUrl(args.eventId, "/matches"),
  };
}

export function digestContent(
  items: Array<{ eventId: string; eventName: string; count: number }>,
): OrganizerNotificationContent {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return {
    subject: copy.digest.subject(total),
    preheader: copy.digest.preheader,
    heading: copy.digest.heading,
    paragraphs: [copy.digest.intro],
    lines: items.map((item) => copy.digest.line(item.eventName, item.count)),
    ctaLabel: copy.digest.cta,
    // One event goes straight to its matches; several go to the dashboard.
    ctaUrl:
      items.length === 1
        ? eventUrl(items[0].eventId, "/matches")
        : `${APP_URL}/dashboard`,
  };
}

export interface WeeklyEventStats {
  eventName: string;
  newAttendees: number;
  totalAttendees: number;
  accepted: number;
  waiting: number;
}

export function weeklyContent(
  events: WeeklyEventStats[],
): OrganizerNotificationContent {
  return {
    subject: copy.weekly.subject,
    preheader: copy.weekly.preheader,
    heading: copy.weekly.heading,
    paragraphs: [copy.weekly.intro],
    lines: events.map((stats) => copy.weekly.line(stats.eventName, stats)),
    ctaLabel: copy.weekly.cta,
    ctaUrl: `${APP_URL}/dashboard`,
  };
}
