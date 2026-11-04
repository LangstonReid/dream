import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { emailSendLimits } from "@/lib/copy/email";
import { runAsBulk } from "@/lib/email/_transport";
import { reserveDailySlot } from "@/lib/email/bulk-cap";
import { CAP_REACHED_CODE } from "@/lib/email/daily-cap";
import { prepareFollowupSends } from "@/lib/email/followup-orchestrator";
import { eventsService } from "@/lib/services";
import { emailLogService } from "@/lib/services/email-log.service";
import { hasSuccessfulSendForAttendee } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { DbMatch } from "@/types/database";
import { toMatch } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface FollowupResult {
  sent: number;
  skipped: number;
  failed: number;
}

/**
 * Manual trigger to send follow-ups for an event. Nothing sends them by date
 * any more (FR-EVT-5), so this is the only way they go out. Per-recipient
 * dedup means re-running is safe and won't double-send.
 */
export async function POST(
  _req: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<FollowupResult>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id: eventId } = await params;

  const { data: event, error: eventError } = await eventsService.getEvent(
    supabase,
    eventId,
  );
  if (eventError || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (!(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  const { data: organizerProfile } = await admin
    .from("users_profiles")
    .select("name, email")
    .eq("id", user.id)
    .single<{ name: string | null; email: string }>();

  const organizerName =
    organizerProfile?.name ?? organizerProfile?.email ?? "the team";

  const { data: matchRows } = await admin
    .from("matches")
    .select("*")
    .eq("event_id", eventId)
    .in("status", ["notified", "accepted", "unlocked"])
    .returns<DbMatch[]>();

  const matches = (matchRows ?? []).map(toMatch);

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  // One bulk run for the whole loop: one pace and one cap count.
  await runAsBulk(async () => {
    for (const match of matches) {
      const prepared = await prepareFollowupSends(admin, {
        match,
        eventName: event.name,
        organizerName,
      });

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

        // Stop at the daily cap and say so in the log, never silently.
        if (!(await reserveDailySlot())) {
          await emailLogService.logEmail(admin, {
            attendeeId: recipient.attendeeId,
            matchId: match.id,
            eventId,
            emailType: "post_event_followup",
            status: "failed",
            error: emailSendLimits.capReached,
            errorCode: CAP_REACHED_CODE,
            attempts: 0,
          });
          failed++;
          continue;
        }

        const result = await recipient.send();
        await emailLogService.logEmail(admin, {
          attendeeId: recipient.attendeeId,
          matchId: match.id,
          eventId,
          emailType: "post_event_followup",
          status: result.success ? "sent" : "failed",
          providerMessageId: result.messageId ?? null,
          error: result.success ? null : (result.error ?? null),
          errorCode: result.success
            ? null
            : (result.errorCode ?? "send_failed"),
          attempts: result.attempts ?? null,
        });

        if (result.success) {
          sent++;
        } else {
          failed++;
        }
      }

      if (sent > 0) {
        await admin
          .from("matches")
          .update({ followup_sent_at: new Date().toISOString() })
          .eq("id", match.id)
          .is("followup_sent_at", null);
      }
    }
  });

  return NextResponse.json({
    success: true,
    data: { sent, skipped, failed },
  });
}
