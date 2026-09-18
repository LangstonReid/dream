import { type NextRequest, NextResponse } from "next/server";
import { CRON_LOOKBACK_START } from "@/lib/cron/window";
import { prepareFollowupSends } from "@/lib/email/followup-orchestrator";
import { emailLogService } from "@/lib/services/email-log.service";
import { hasSuccessfulSendForAttendee } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatch } from "@/types/database";
import { toMatch } from "@/types/entities";

const FOLLOWUP_DELAY_HOURS = 48;
const FOLLOWUP_DELAY_MS = FOLLOWUP_DELAY_HOURS * 60 * 60 * 1000;

/**
 * Cron, auto-fires the Email 08 follow-up 48h after an event's end time.
 * Per-recipient dedup so re-runs are safe. Stamps match.followup_sent_at when
 * any recipient receives the email; further runs short-circuit per recipient
 * via email_log.
 *
 * Auth: set CRON_SECRET and call with `Authorization: Bearer <secret>`.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message:
          "CRON_SECRET is not configured. Refusing to run in production.",
      },
      { status: 500 },
    );
  }

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - FOLLOWUP_DELAY_MS).toISOString();

  const { data: dueEvents } = await admin
    .from("events")
    .select("id, name, organizer_id, event_date")
    .not("event_date", "is", null)
    .lte("event_date", cutoff)
    // Only recent events. Without this floor every past event is re-read on
    // every tick forever, and the email_log check below runs for each one.
    .gte("event_date", CRON_LOOKBACK_START())
    .returns<
      Array<{
        id: string;
        name: string;
        organizer_id: string;
        event_date: string;
      }>
    >();

  if (!dueEvents || dueEvents.length === 0) {
    return NextResponse.json({
      success: true,
      summary: { events: 0, sent: 0, skipped: 0, failed: 0 },
    });
  }

  const eventMap = new Map(dueEvents.map((e) => [e.id, e]));
  const eventIds = dueEvents.map((e) => e.id);

  const { data: matchRows } = await admin
    .from("matches")
    .select("*")
    .in("event_id", eventIds)
    .in("status", ["notified", "accepted", "unlocked"])
    .returns<DbMatch[]>();

  const matches = (matchRows ?? []).map(toMatch);

  // Cache organizer names per event so we don't refetch per match
  const organizerNames = new Map<string, string>();

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const match of matches) {
    const event = eventMap.get(match.eventId);
    if (!event) {
      skipped++;
      continue;
    }

    let organizerName = organizerNames.get(event.id);
    if (!organizerName) {
      const { data: organizerProfile } = await admin
        .from("users_profiles")
        .select("name, email")
        .eq("id", event.organizer_id)
        .single<{ name: string | null; email: string }>();
      organizerName =
        organizerProfile?.name ?? organizerProfile?.email ?? "the team";
      organizerNames.set(event.id, organizerName);
    }

    const prepared = await prepareFollowupSends(admin, {
      match,
      eventName: event.name,
      organizerName,
    });

    let anySentThisMatch = false;
    for (const recipient of [prepared.dreamer, prepared.giver]) {
      if (!recipient) {
        skipped++;
        continue;
      }

      const alreadySent = await hasSuccessfulSendForAttendee(
        admin,
        match.id,
        recipient.attendeeId,
        "post_event_followup",
      );
      if (alreadySent) {
        skipped++;
        continue;
      }

      const result = await recipient.send();
      await emailLogService.logEmail(admin, {
        attendeeId: recipient.attendeeId,
        matchId: match.id,
        emailType: "post_event_followup",
        status: result.success ? "sent" : "failed",
      });

      if (result.success) {
        sent++;
        anySentThisMatch = true;
      } else {
        failed++;
      }
    }

    if (anySentThisMatch) {
      await admin
        .from("matches")
        .update({ followup_sent_at: new Date().toISOString() })
        .eq("id", match.id)
        .is("followup_sent_at", null);
    }
  }

  return NextResponse.json({
    success: true,
    summary: {
      events: dueEvents.length,
      candidates: matches.length,
      sent,
      skipped,
      failed,
      followupDelayHours: FOLLOWUP_DELAY_HOURS,
    },
  });
}

export const GET = handler;
export const POST = handler;
