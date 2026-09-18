import { type NextRequest, NextResponse } from "next/server";
import { CRON_LOOKBACK_START } from "@/lib/cron/window";
import { sendEventSummaryEmail } from "@/lib/email/send-event-summary";
import { createAdminClient } from "@/lib/supabase/admin";
import { SENT_STATUSES } from "@/types/entities";

/**
 * Post-event summary cron (spec M3).
 *
 * Once per event, after the event_date has passed, emails the organizer a
 * recap containing Dreams submitted, Gives offered, matches made, and
 * contacts unlocked, the same four Event Recap metrics surfaced on the
 * organizer dashboard.
 *
 * Authentication mirrors the other cron routes: set CRON_SECRET and call
 * with `Authorization: Bearer <secret>`. Schedule with Vercel Cron or any
 * other trigger, hourly is reasonable.
 *
 * Dedup: one `email_log` row per event with `email_type='post_event_summary'`
 * and `status='sent'`. Repeat cron runs no-op for already-summarized events.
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

  // Events whose event_date has passed. We do NOT filter by status so
  // already-archived events still get their recap if they haven't had one.
  const { data: dueEvents } = await admin
    .from("events")
    .select("id, name, organizer_id, event_date")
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
      }>
    >();

  if (!dueEvents || dueEvents.length === 0) {
    return NextResponse.json({
      success: true,
      summary: { events: 0, attempted: 0, sent: 0, skipped: 0, failed: 0 },
    });
  }

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const event of dueEvents) {
    // Dedup, skip if we already have a successful summary send logged.
    const { data: priorLog } = await admin
      .from("email_log")
      .select("id")
      .eq("event_id", event.id)
      .eq("email_type", "post_event_summary")
      .in("status", SENT_STATUSES)
      .limit(1);

    if (priorLog && priorLog.length > 0) {
      skipped++;
      continue;
    }

    // Resolve organizer identity.
    const { data: organizer } = await admin
      .from("users_profiles")
      .select("id, name, email")
      .eq("id", event.organizer_id)
      .single<{ id: string; name: string | null; email: string }>();

    if (!organizer?.email) {
      skipped++;
      continue;
    }

    // Pull the four recap metrics, same query set as the Event Recap block
    // on the organizer dashboard. head=true so no rows are transferred.
    const [dreamsRes, givesRes, matchesRes, contactsRes] = await Promise.all([
      admin
        .from("dreams")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id),
      admin
        .from("gives")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id),
      admin
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id)
        .in("status", ["accepted", "unlocked"]),
      admin
        .from("activity_log")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id)
        .eq("action", "attendee.contact_copied"),
    ]);

    attempted++;

    const result = await sendEventSummaryEmail({
      to: organizer.email,
      organizerName: organizer.name ?? organizer.email,
      eventId: event.id,
      eventName: event.name,
      stats: {
        dreamsSubmitted: dreamsRes.count ?? 0,
        givesOffered: givesRes.count ?? 0,
        matchesMade: matchesRes.count ?? 0,
        contactsUnlocked: contactsRes.count ?? 0,
      },
    });

    // Log either outcome. Status 'sent' closes out the dedup window; 'failed'
    // leaves the door open for a retry on the next cron tick.
    await admin.from("email_log").insert({
      user_id: organizer.id,
      event_id: event.id,
      email_type: "post_event_summary",
      status: result.success ? "sent" : "failed",
    });

    if (result.success) {
      sent++;
    } else {
      failed++;
    }
  }

  return NextResponse.json({
    success: true,
    summary: {
      events: dueEvents.length,
      attempted,
      sent,
      skipped,
      failed,
    },
  });
}

export const GET = handler;
export const POST = handler;
