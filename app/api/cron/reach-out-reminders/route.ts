import { type NextRequest, NextResponse } from "next/server";
import { combineDescriptions, phraseForEmail } from "@/lib/ai/email-phrasing";
import { requireCronSecret } from "@/lib/auth";
import { emailSendLimits } from "@/lib/copy/email";
import { runAsBulk } from "@/lib/email/_transport";
import { reserveDailySlot } from "@/lib/email/bulk-cap";
import { CAP_REACHED_CODE } from "@/lib/email/daily-cap";
import { sendReachOutReminderEmail } from "@/lib/email/send-reach-out-reminder";
import { emailLogService } from "@/lib/services/email-log.service";
import { hasSuccessfulSendForAttendee } from "@/lib/services/match-emails.service";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatch } from "@/types/database";
import { ACTIVITY_ACTIONS, toMatch } from "@/types/entities";

const REACH_OUT_REMINDER_DELAY_HOURS = 72;
const REACH_OUT_REMINDER_DELAY_MS =
  REACH_OUT_REMINDER_DELAY_HOURS * 60 * 60 * 1000;

interface ClickRow {
  attendee_id: string | null;
  event_id: string | null;
  metadata: { matchId?: string } | null;
  created_at: string;
}

/**
 * Cron, fires the reach-out reminder 72h after an attendee clicks
 * "I want to reach out" on Email 08, if no further action has been taken.
 * Hard ceiling: one reminder per (matchId, attendeeId).
 *
 * Auth: set CRON_SECRET and call with `Authorization: Bearer <secret>`.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  const cron = requireCronSecret(request);
  if (!cron.ok) return cron.response;

  const admin = createAdminClient();
  const cutoff = new Date(
    Date.now() - REACH_OUT_REMINDER_DELAY_MS,
  ).toISOString();

  const { data: clicks } = await admin
    .from("activity_log")
    .select("attendee_id, event_id, metadata, created_at")
    .eq("action", ACTIVITY_ACTIONS.ATTENDEE_REACH_OUT_CLICKED)
    .lte("created_at", cutoff)
    .returns<ClickRow[]>();

  if (!clicks || clicks.length === 0) {
    return NextResponse.json({
      success: true,
      summary: { candidates: 0, sent: 0, skipped: 0, failed: 0 },
    });
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const click of clicks) {
    const matchId = click.metadata?.matchId;
    const attendeeId = click.attendee_id;
    if (!matchId || !attendeeId) {
      skipped++;
      continue;
    }

    // Hard ceiling: one reminder per (matchId, attendeeId).
    const alreadyReminded = await hasSuccessfulSendForAttendee(
      admin,
      matchId,
      attendeeId,
      "post_event_followup_reach_out_reminder",
    );
    if (alreadyReminded) {
      skipped++;
      continue;
    }

    const { data: matchRow } = await admin
      .from("matches")
      .select("*")
      .eq("id", matchId)
      .single<DbMatch>();
    if (!matchRow) {
      skipped++;
      continue;
    }
    const match = toMatch(matchRow);

    // No further nudges if attendee already closed the loop on this match.
    if (
      match.outcomeNote ||
      match.status === "unlocked" ||
      match.status === "declined" ||
      match.status === "deleted"
    ) {
      skipped++;
      continue;
    }

    const dreamerId = getReceiverAttendeeId(match);
    const giverId = getGiverAttendeeId(match);
    if (!dreamerId || !giverId) {
      skipped++;
      continue;
    }
    const isDreamer = attendeeId === dreamerId;
    const otherAttendeeId = isDreamer ? giverId : dreamerId;

    const { data: event } = await admin
      .from("events")
      .select("id, name, organizer_id")
      .eq("id", match.eventId)
      .single<{ id: string; name: string; organizer_id: string }>();
    if (!event) {
      skipped++;
      continue;
    }

    const [
      { data: recipient },
      { data: other },
      { data: otherProfile },
      { data: organizerProfile },
    ] = await Promise.all([
      admin
        .from("event_attendees")
        .select(
          "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
        )
        .eq("id", attendeeId)
        .single<{
          id: string;
          name: string;
          email: string;
          notification_email: string | null;
          token: string;
          unsubscribe_token: string;
          email_opt_out_at: string | null;
          email_bounced_at: string | null;
        }>(),
      admin
        .from("event_attendees")
        .select("id, name, email, notification_email")
        .eq("id", otherAttendeeId)
        .single<{
          id: string;
          name: string;
          email: string;
          notification_email: string | null;
        }>(),
      admin
        .from("attendee_profiles")
        .select("full_name, occupation, photo_url")
        .eq("attendee_id", otherAttendeeId)
        .maybeSingle<{
          full_name: string | null;
          occupation: string | null;
          photo_url: string | null;
        }>(),
      admin
        .from("users_profiles")
        .select("name, email")
        .eq("id", event.organizer_id)
        .single<{ name: string | null; email: string }>(),
    ]);

    if (!recipient || !other) {
      skipped++;
      continue;
    }

    const organizerName =
      organizerProfile?.name ?? organizerProfile?.email ?? "the team";
    const matchFullName = otherProfile?.full_name ?? other.name;
    const matchOccupation =
      otherProfile?.occupation || "Member of this community";
    const matchFirstName = matchFullName.split(/\s+/)[0] ?? matchFullName;
    const recipientFirstName = recipient.name.split(/\s+/)[0] ?? recipient.name;

    // Re-phrase the recipient's own Dream/Give for the card label
    const ownSourceTable = isDreamer ? "dreams" : "gives";
    const ownIdField = isDreamer ? match.dreamId : match.giveId;
    let ownRaw = "";
    if (ownIdField) {
      const { data: row } = await admin
        .from(ownSourceTable)
        .select("description")
        .eq("id", ownIdField)
        .single<{ description: string }>();
      ownRaw = row?.description ?? "";
    }
    if (!ownRaw) {
      const { data: rows } = await admin
        .from(ownSourceTable)
        .select("description")
        .eq("attendee_id", attendeeId)
        .eq("event_id", match.eventId)
        .returns<Array<{ description: string }>>();
      ownRaw = combineDescriptions(rows ?? []);
    }

    // Stop at the daily cap before spending anything on this one, and say so
    // in the log.
    if (!(await reserveDailySlot())) {
      await emailLogService.logEmail(admin, {
        attendeeId,
        matchId: match.id,
        emailType: "post_event_followup_reach_out_reminder",
        status: "failed",
        error: emailSendLimits.capReached,
        errorCode: CAP_REACHED_CODE,
        attempts: 0,
      });
      failed++;
      continue;
    }

    const phrased = await phraseForEmail({
      raw: ownRaw,
      context: isDreamer ? "followup_dream_label" : "followup_give_label",
    });

    const result = await sendReachOutReminderEmail(
      isDreamer
        ? {
            version: "dreamer",
            to: recipient.notification_email ?? recipient.email,
            recipientFirstName,
            matchFirstName,
            matchFullName,
            matchOccupation,
            matchPhotoUrl: otherProfile?.photo_url ?? null,
            matchEmail: other.notification_email ?? other.email,
            eventName: event.name,
            matchId: match.id,
            attendeeToken: recipient.token,
            unsubscribeToken: recipient.unsubscribe_token,
            organizerName,
            dreamLabel: phrased,
          }
        : {
            version: "giver",
            to: recipient.notification_email ?? recipient.email,
            recipientFirstName,
            matchFirstName,
            matchFullName,
            matchOccupation,
            matchPhotoUrl: otherProfile?.photo_url ?? null,
            matchEmail: other.notification_email ?? other.email,
            eventName: event.name,
            matchId: match.id,
            attendeeToken: recipient.token,
            unsubscribeToken: recipient.unsubscribe_token,
            organizerName,
            giveLabel: phrased,
          },
    );

    await emailLogService.logEmail(admin, {
      attendeeId,
      matchId: match.id,
      emailType: "post_event_followup_reach_out_reminder",
      status: result.success ? "sent" : "failed",
      providerMessageId: result.messageId ?? null,
      error: result.success ? null : (result.error ?? null),
      errorCode: result.success ? null : (result.errorCode ?? "send_failed"),
      attempts: result.attempts ?? null,
    });

    if (result.success) sent++;
    else failed++;
  }

  return NextResponse.json({
    success: true,
    summary: {
      candidates: clicks.length,
      sent,
      skipped,
      failed,
      reachOutReminderDelayHours: REACH_OUT_REMINDER_DELAY_HOURS,
    },
  });
}

// Reminders go out in one run, so they are paced like any other bulk send.
// At 2 a second a few hundred take minutes, so the run gets the long limit.
export const maxDuration = 300;

export const GET = (request: NextRequest) => runAsBulk(() => handler(request));
export const POST = (request: NextRequest) => runAsBulk(() => handler(request));
