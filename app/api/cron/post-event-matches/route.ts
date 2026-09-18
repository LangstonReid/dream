import { type NextRequest, NextResponse } from "next/server";
import { CRON_LOOKBACK_START } from "@/lib/cron/window";
import { sendMatchNotificationPair } from "@/lib/email/match-notification-orchestrator";
import { activityLogService, matchesService } from "@/lib/services";
import { orchestrateMatchEmail } from "@/lib/services/match-emails.service";
import { getReceiverAttendeeId } from "@/lib/services/matches.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatch } from "@/types/database";
import { ACTIVITY_ACTIONS, toMatch } from "@/types/entities";

/**
 * Cron route, flushes match notification emails for events configured with
 * `match_delivery_timing = 'after'`, once the event_date has passed.
 *
 * Authentication mirrors /api/cron/match-reminders: set CRON_SECRET and call
 * with `Authorization: Bearer <secret>`. Schedule with Vercel Cron or any
 * other trigger.
 *
 * Idempotent. The orchestrator dedupes on (matchId, 'match_notification'), so
 * repeated runs will not double-send. Matches are transitioned from `pending`
 * to `notified` only after a successful send.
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
  const now = new Date().toISOString();

  // Events with `after` timing whose event_date has passed. We select those
  // first, then fan out to their pending matches, keeps the query small and
  // avoids pulling every event on every cron tick.
  const { data: dueEvents } = await admin
    .from("events")
    .select(
      "id, name, organizer_id, event_date, match_delivery_timing, logo_url, accent_color",
    )
    .eq("match_delivery_timing", "after")
    .not("event_date", "is", null)
    .lte("event_date", now)
    // Only recent events. Without this floor every past event is re-read on
    // every tick forever, and the email_log check below runs for each one.
    .gte("event_date", CRON_LOOKBACK_START())
    .returns<
      Array<{
        id: string;
        name: string;
        organizer_id: string;
        event_date: string;
        match_delivery_timing: string;
        logo_url: string | null;
        accent_color: string | null;
      }>
    >();

  if (!dueEvents || dueEvents.length === 0) {
    return NextResponse.json({
      success: true,
      summary: { events: 0, attempted: 0, sent: 0, skipped: 0, failed: 0 },
    });
  }

  const eventMap = new Map(dueEvents.map((e) => [e.id, e]));
  const eventIds = dueEvents.map((e) => e.id);

  const { data: matchRows } = await admin
    .from("matches")
    .select("*")
    .in("event_id", eventIds)
    .eq("status", "pending")
    .returns<DbMatch[]>();

  const matches = (matchRows ?? []).map(toMatch);

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const match of matches) {
    const event = eventMap.get(match.eventId);
    if (!event) {
      skipped++;
      continue;
    }

    const receiverAttendeeId = getReceiverAttendeeId(match);
    if (!receiverAttendeeId) {
      skipped++;
      continue;
    }

    const { data: organizerProfile } = await admin
      .from("users_profiles")
      .select("name, email")
      .eq("id", event.organizer_id)
      .single<{ name: string | null; email: string }>();

    const organizerName =
      organizerProfile?.name ?? organizerProfile?.email ?? "The Organizer";

    const result = await orchestrateMatchEmail(admin, {
      userId: event.organizer_id,
      matchId: match.id,
      emailType: "match_notification",
      send: () =>
        sendMatchNotificationPair(
          admin,
          match,
          {
            id: event.id,
            name: event.name,
            logoUrl: event.logo_url,
            accentColor: event.accent_color,
          },
          organizerName,
        ),
    });

    if (!result.attempted) {
      skipped++;
      continue;
    }
    attempted++;

    if (result.success) {
      sent++;
      await matchesService.transitionStatus(admin, match.id, "notified");
      await activityLogService.logActivity(admin, {
        eventId: match.eventId,
        userId: event.organizer_id,
        action: ACTIVITY_ACTIONS.MATCH_NOTIFIED,
        metadata: {
          matchId: match.id,
          receiverAttendeeId,
          autoTriggeredByCron: "post_event",
        },
      });
    } else {
      failed++;
    }
  }

  return NextResponse.json({
    success: true,
    summary: {
      events: dueEvents.length,
      candidates: matches.length,
      attempted,
      sent,
      skipped,
      failed,
    },
  });
}

export const GET = handler;
export const POST = handler;
