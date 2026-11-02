/**
 * Organizer notifications: who gets each email, whether it was already sent,
 * and the four ways one is triggered.
 *
 * - An attendee finishes onboarding, and a match is accepted, are called from
 *   the request that causes them, after the response.
 * - The daily digest and the weekly summary are called from their crons.
 *
 * Everyone in the event's organization who has that email turned on gets it
 * (SRS FR-ORG-1, FR-ORG-2). Every send is written to `email_log`, and each is
 * checked against it first, so a repeated request or a repeated cron never
 * sends twice (NFR-9). Nothing here throws: a failed send is logged and counted.
 */

import {
  type NotificationKey,
  readNotificationPrefs,
} from "@/lib/organizer/notification-prefs";
import { emailLogService } from "@/lib/services/email-log.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { type EmailType, SENT_STATUSES } from "@/types/entities";

import {
  acceptedContent,
  digestContent,
  onboardingContent,
  type WeeklyEventStats,
  weeklyContent,
} from "./organizer-notification-content";
import {
  type OrganizerNotificationContent,
  sendOrganizerNotification,
} from "./send-organizer-notification";

type Admin = ReturnType<typeof createAdminClient>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The UTC day, such as 2026-11-04. One digest per organizer per day. */
export function dayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** The ISO week, such as 2026-W45. One summary per organizer per week. */
export function weekKey(now: Date): string {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  // The week belongs to the year of its Thursday.
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / DAY_MS + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export interface SendCounts {
  sent: number;
  skipped: number;
  failed: number;
}

const empty = (): SendCounts => ({ sent: 0, skipped: 0, failed: 0 });

interface Recipient {
  userId: string;
  email: string;
  token: string;
}

interface EventInfo {
  id: string;
  name: string;
}

/**
 * For each event, the organizers who should get this kind of email: members of
 * the event's organization (and its creator) who are active and have it on.
 * Archived events are read only and send nothing.
 */
async function recipientsForEvents(
  admin: Admin,
  eventIds: string[],
  key: NotificationKey,
): Promise<{
  events: Map<string, EventInfo>;
  byEvent: Map<string, Recipient[]>;
}> {
  const events = new Map<string, EventInfo>();
  const byEvent = new Map<string, Recipient[]>();
  if (eventIds.length === 0) return { events, byEvent };

  const { data: eventRows } = await admin
    .from("events")
    .select("id, name, organization_id, organizer_id")
    .in("id", eventIds)
    .neq("status", "archived");
  if (!eventRows?.length) return { events, byEvent };

  const orgIds = [...new Set(eventRows.map((e) => e.organization_id))];
  const { data: memberRows } = await admin
    .from("organization_members")
    .select("organization_id, user_id")
    .in("organization_id", orgIds);

  const membersByOrg = new Map<string, Set<string>>();
  for (const row of memberRows ?? []) {
    const set = membersByOrg.get(row.organization_id) ?? new Set<string>();
    set.add(row.user_id);
    membersByOrg.set(row.organization_id, set);
  }

  const userIds = new Set<string>();
  for (const event of eventRows) {
    userIds.add(event.organizer_id);
    for (const id of membersByOrg.get(event.organization_id) ?? []) {
      userIds.add(id);
    }
  }
  const { data: profiles } = await admin
    .from("users_profiles")
    .select(
      "id, email, notification_prefs, notification_unsubscribe_token, is_deleted, is_active",
    )
    .in("id", [...userIds]);

  const wanted = new Map<string, Recipient>();
  for (const profile of profiles ?? []) {
    if (profile.is_deleted || profile.is_active === false) continue;
    if (!profile.email) continue;
    if (!readNotificationPrefs(profile.notification_prefs)[key]) continue;
    wanted.set(profile.id, {
      userId: profile.id,
      email: profile.email,
      token: profile.notification_unsubscribe_token,
    });
  }

  for (const event of eventRows) {
    events.set(event.id, { id: event.id, name: event.name });
    const ids = new Set([
      event.organizer_id,
      ...(membersByOrg.get(event.organization_id) ?? []),
    ]);
    byEvent.set(
      event.id,
      [...ids].flatMap((id) => {
        const recipient = wanted.get(id);
        return recipient ? [recipient] : [];
      }),
    );
  }
  return { events, byEvent };
}

async function alreadySent(
  admin: Admin,
  args: { userId: string; emailType: EmailType; dedupeKey: string },
): Promise<boolean> {
  const { count, error } = await admin
    .from("email_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", args.userId)
    .eq("email_type", args.emailType)
    .eq("dedupe_key", args.dedupeKey)
    .in("status", [...SENT_STATUSES]);
  // If the log cannot be read, send nothing: a missed email is better than a
  // repeated one.
  return error !== null || (count ?? 0) > 0;
}

async function deliver(
  admin: Admin,
  recipient: Recipient,
  args: {
    emailType: EmailType;
    /** What this email is about. One is sent per recipient, type and key. */
    dedupeKey: string;
    eventId?: string;
    content: OrganizerNotificationContent;
  },
  counts: SendCounts,
): Promise<void> {
  if (
    await alreadySent(admin, {
      userId: recipient.userId,
      emailType: args.emailType,
      dedupeKey: args.dedupeKey,
    })
  ) {
    counts.skipped += 1;
    return;
  }
  const result = await sendOrganizerNotification({
    to: recipient.email,
    content: args.content,
    unsubscribeToken: recipient.token,
    tag: args.emailType,
  });
  // The row is for the organizer. It is deliberately not tied to the attendee
  // or the match, so it never shows up in an attendee's own email history.
  const logged = await emailLogService.logEmail(admin, {
    userId: recipient.userId,
    eventId: args.eventId,
    dedupeKey: args.dedupeKey,
    emailType: args.emailType,
    status: result.success ? "sent" : "failed",
    providerMessageId: result.messageId ?? null,
    error: result.success ? null : (result.error ?? null),
  });
  if (logged.error) {
    console.error("Could not log an organizer email:", logged.error);
  }
  if (result.success) counts.sent += 1;
  else counts.failed += 1;
}

/** An attendee finished onboarding. */
export async function notifyOnboardingComplete(
  eventId: string,
  attendeeId: string,
): Promise<SendCounts> {
  const counts = empty();
  try {
    const admin = createAdminClient();
    const [{ events, byEvent }, attendee] = await Promise.all([
      recipientsForEvents(admin, [eventId], "onboarding"),
      admin
        .from("event_attendees")
        .select("name")
        .eq("id", attendeeId)
        .maybeSingle(),
    ]);
    const event = events.get(eventId);
    if (!event) return counts;
    const content = onboardingContent({
      eventId,
      eventName: event.name,
      attendeeName: attendee.data?.name?.trim() || "An attendee",
    });
    for (const recipient of byEvent.get(eventId) ?? []) {
      await deliver(
        admin,
        recipient,
        {
          emailType: "organizer_onboarding_complete",
          dedupeKey: attendeeId,
          eventId,
          content,
        },
        counts,
      );
    }
  } catch (err) {
    console.error("Organizer onboarding notification failed:", err);
  }
  return counts;
}

/** One side of a match accepted it. Each side's acceptance is its own email. */
export async function notifyMatchAccepted(args: {
  eventId: string;
  matchId: string;
  acceptedByAttendeeId: string;
  otherAttendeeId: string | null;
  bothAccepted: boolean;
}): Promise<SendCounts> {
  const counts = empty();
  try {
    const admin = createAdminClient();
    const [{ events, byEvent }, people] = await Promise.all([
      recipientsForEvents(admin, [args.eventId], "accepted"),
      admin
        .from("event_attendees")
        .select("id, name")
        .in(
          "id",
          [args.acceptedByAttendeeId, args.otherAttendeeId].filter(
            (id): id is string => id !== null,
          ),
        ),
    ]);
    const event = events.get(args.eventId);
    if (!event) return counts;
    const nameOf = (id: string | null) =>
      people.data?.find((p) => p.id === id)?.name?.trim() || "An attendee";
    const content = acceptedContent({
      eventId: args.eventId,
      eventName: event.name,
      accepterName: nameOf(args.acceptedByAttendeeId),
      otherName: nameOf(args.otherAttendeeId),
      bothAccepted: args.bothAccepted,
    });
    for (const recipient of byEvent.get(args.eventId) ?? []) {
      await deliver(
        admin,
        recipient,
        {
          emailType: "organizer_match_accepted",
          // Each side's acceptance is its own email, so the key has both.
          dedupeKey: `${args.matchId}:${args.acceptedByAttendeeId}`,
          eventId: args.eventId,
          content,
        },
        counts,
      );
    }
  } catch (err) {
    console.error("Organizer match notification failed:", err);
  }
  return counts;
}

/** Suggestions that arrived in the last day, one email per organizer. */
export async function sendDailyDigest(now = new Date()): Promise<SendCounts> {
  const counts = empty();
  const admin = createAdminClient();
  const cutoff = new Date(now.getTime() - DAY_MS).toISOString();

  const { data: rows } = await admin
    .from("match_suggestions")
    .select("event_id")
    .eq("status", "pending_review")
    .gte("created_at", cutoff);
  const perEvent = new Map<string, number>();
  for (const row of rows ?? []) {
    perEvent.set(row.event_id, (perEvent.get(row.event_id) ?? 0) + 1);
  }
  if (perEvent.size === 0) return counts;

  const { events, byEvent } = await recipientsForEvents(
    admin,
    [...perEvent.keys()],
    "suggestions",
  );

  const perRecipient = new Map<
    string,
    {
      recipient: Recipient;
      items: Array<{ eventId: string; eventName: string; count: number }>;
    }
  >();
  for (const [eventId, count] of perEvent) {
    const event = events.get(eventId);
    if (!event) continue;
    for (const recipient of byEvent.get(eventId) ?? []) {
      const entry = perRecipient.get(recipient.userId) ?? {
        recipient,
        items: [],
      };
      entry.items.push({ eventId, eventName: event.name, count });
      perRecipient.set(recipient.userId, entry);
    }
  }

  for (const { recipient, items } of perRecipient.values()) {
    await deliver(
      admin,
      recipient,
      {
        emailType: "organizer_digest",
        dedupeKey: dayKey(now),
        content: digestContent(items),
      },
      counts,
    );
  }
  return counts;
}

/** How each event with recent activity moved in the last seven days. */
export async function sendWeeklySummary(now = new Date()): Promise<SendCounts> {
  const counts = empty();
  const admin = createAdminClient();
  const cutoff = new Date(now.getTime() - 7 * DAY_MS).toISOString();

  // Only events something happened in this week are summarised.
  const [joined, accepted, waiting] = await Promise.all([
    admin.from("event_attendees").select("event_id").gte("created_at", cutoff),
    admin
      .from("matches")
      .select("event_id")
      .or(`accepted_by_a_at.gte.${cutoff},accepted_by_b_at.gte.${cutoff}`),
    admin
      .from("match_suggestions")
      .select("event_id")
      .eq("status", "pending_review"),
  ]);
  const candidates = new Set<string>();
  for (const result of [joined, accepted, waiting]) {
    for (const row of result.data ?? []) candidates.add(row.event_id);
  }
  if (candidates.size === 0) return counts;

  const { events, byEvent } = await recipientsForEvents(
    admin,
    [...candidates],
    "weekly",
  );

  const statsFor = async (eventId: string, name: string) => {
    const count = async (query: PromiseLike<{ count: number | null }>) =>
      (await query).count ?? 0;
    const [totalAttendees, newAttendees, acceptedCount, waitingCount] =
      await Promise.all([
        count(
          admin
            .from("event_attendees")
            .select("id", { count: "exact", head: true })
            .eq("event_id", eventId),
        ),
        count(
          admin
            .from("event_attendees")
            .select("id", { count: "exact", head: true })
            .eq("event_id", eventId)
            .gte("created_at", cutoff),
        ),
        count(
          admin
            .from("matches")
            .select("id", { count: "exact", head: true })
            .eq("event_id", eventId)
            .or(
              `accepted_by_a_at.gte.${cutoff},accepted_by_b_at.gte.${cutoff}`,
            ),
        ),
        count(
          admin
            .from("match_suggestions")
            .select("id", { count: "exact", head: true })
            .eq("event_id", eventId)
            .eq("status", "pending_review"),
        ),
      ]);
    return {
      eventName: name,
      totalAttendees,
      newAttendees,
      accepted: acceptedCount,
      waiting: waitingCount,
    } satisfies WeeklyEventStats;
  };

  const stats = new Map<string, WeeklyEventStats>();
  for (const [eventId, event] of events) {
    stats.set(eventId, await statsFor(eventId, event.name));
  }

  const perRecipient = new Map<
    string,
    { recipient: Recipient; items: WeeklyEventStats[] }
  >();
  for (const [eventId, recipients] of byEvent) {
    const eventStats = stats.get(eventId);
    if (!eventStats) continue;
    for (const recipient of recipients) {
      const entry = perRecipient.get(recipient.userId) ?? {
        recipient,
        items: [],
      };
      entry.items.push(eventStats);
      perRecipient.set(recipient.userId, entry);
    }
  }

  for (const { recipient, items } of perRecipient.values()) {
    await deliver(
      admin,
      recipient,
      {
        emailType: "organizer_weekly",
        dedupeKey: weekKey(now),
        content: weeklyContent(items),
      },
      counts,
    );
  }
  return counts;
}
