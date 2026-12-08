import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { sendMatchNotificationPair } from "@/lib/email/match-notification-orchestrator";
import { sendMatchReminderPair } from "@/lib/email/match-reminder-orchestrator";
import { sendCelebratoryEmail } from "@/lib/email/send-celebratory";
import { sendContactRevealEmail } from "@/lib/email/send-contact-reveal";
import { eventsService, matchesService } from "@/lib/services";
import {
  getLatestEmailLogByType,
  type MatchEmailType,
  orchestrateMatchEmail,
} from "@/lib/services/match-emails.service";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

interface ResendBody {
  emailType?: MatchEmailType;
}

const ALL_TYPES: MatchEmailType[] = [
  "match_notification",
  "contact_reveal",
  "celebratory",
  "reminder",
];

/**
 * Resend a previously-failed lifecycle email for a match. Only retries entries
 * whose latest log row for the requested email type is `failed`, never sends
 * fresh on a clean match (use the notify route for that).
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ emailType: MatchEmailType }>>> {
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

  const { id: eventId, matchId } = await params;

  // Authorize: organizer or super_admin
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role, name, email")
      .eq("id", user.id)
      .single<{ user_role: string; name: string | null; email: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";
  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  const { data: match } = await matchesService.getMatch(admin, matchId);
  if (!match || match.eventId !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found" },
      { status: 404 },
    );
  }

  // Refuse to resend on stale matches whose underlying Dream or Give was
  // deleted by the attendee. The cascade nulls the FK and we soft-delete the
  // match, re-notifying would email the other side about a non-existent ask.
  if (match.status === "deleted") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          "This match was removed because the attendee deleted the underlying Dream or Give. Re-notify is disabled.",
      },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as ResendBody;

  // Determine which email type to resend. If the caller specified one, validate
  // it. Otherwise, find the most recent failed entry across all types.
  let targetType: MatchEmailType | null = null;
  if (body.emailType) {
    if (!ALL_TYPES.includes(body.emailType)) {
      return NextResponse.json(
        { data: null, success: false, message: "Unknown email type." },
        { status: 400 },
      );
    }
    const latest = await getLatestEmailLogByType(
      admin,
      matchId,
      body.emailType,
    );
    if (latest?.status !== "failed") {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message:
            "There is no failed email of that type to resend for this match.",
        },
        { status: 400 },
      );
    }
    targetType = body.emailType;
  } else {
    // Find the most recently failed type for this match
    let latestFailedAt: string | null = null;
    for (const t of ALL_TYPES) {
      const row = await getLatestEmailLogByType(admin, matchId, t);
      if (row?.status === "failed") {
        if (!latestFailedAt || row.sentAt > latestFailedAt) {
          latestFailedAt = row.sentAt;
          targetType = t;
        }
      }
    }
    if (!targetType) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "There are no failed emails to resend for this match.",
        },
        { status: 400 },
      );
    }
  }

  // Resolve recipients
  const giverAttendeeId = getGiverAttendeeId(match);
  const receiverAttendeeId = getReceiverAttendeeId(match);

  const [giverRes, receiverRes] = await Promise.all([
    giverAttendeeId
      ? admin
          .from("event_attendees")
          .select(
            "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
          )
          .eq("id", giverAttendeeId)
          .single<{
            id: string;
            name: string;
            email: string;
            notification_email: string | null;
            token: string;
            unsubscribe_token: string;
            email_opt_out_at: string | null;
            email_bounced_at: string | null;
          }>()
      : Promise.resolve({ data: null }),
    receiverAttendeeId
      ? admin
          .from("event_attendees")
          .select(
            "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
          )
          .eq("id", receiverAttendeeId)
          .single<{
            id: string;
            name: string;
            email: string;
            notification_email: string | null;
            token: string;
            unsubscribe_token: string;
            email_opt_out_at: string | null;
            email_bounced_at: string | null;
          }>()
      : Promise.resolve({ data: null }),
  ]);

  const giver = giverRes.data;
  const receiver = receiverRes.data;
  if (!receiver) {
    return NextResponse.json(
      { data: null, success: false, message: "Receiver attendee not found." },
      { status: 404 },
    );
  }

  const organizerName =
    profileResult.data?.name ?? profileResult.data?.email ?? "The Organizer";

  // Dispatch the right send for the target type
  const result = await orchestrateMatchEmail(admin, {
    userId: user.id,
    matchId,
    emailType: targetType,
    send: async () => {
      switch (targetType) {
        case "match_notification":
          return sendMatchNotificationPair(admin, match, event, organizerName);
        case "contact_reveal": {
          if (!giver) return { success: false, error: "Giver not found" };
          const [g, r] = await Promise.all([
            sendContactRevealEmail({
              to: giver.notification_email ?? giver.email,
              recipientName: giver.name,
              otherName: receiver.name,
              otherEmail: receiver.notification_email ?? receiver.email,
              role: "giver",
              eventName: event.name,
              eventId,
              token: giver.token,
              unsubscribeToken: giver.unsubscribe_token,
              organizerLogoUrl: event.logoUrl,
              organizerAccentColor: event.accentColor,
            }),
            sendContactRevealEmail({
              to: receiver.notification_email ?? receiver.email,
              recipientName: receiver.name,
              otherName: giver.name,
              otherEmail: giver.notification_email ?? giver.email,
              role: "receiver",
              eventName: event.name,
              eventId,
              token: receiver.token,
              unsubscribeToken: receiver.unsubscribe_token,
              organizerLogoUrl: event.logoUrl,
              organizerAccentColor: event.accentColor,
            }),
          ]);
          if (g.success && r.success) return { success: true };
          return {
            success: false,
            error: g.error ?? r.error ?? "Send failed",
          };
        }
        case "celebratory":
          if (!giver) return { success: false, error: "Giver not found" };
          return sendCelebratoryEmail({
            to: receiver.notification_email ?? receiver.email,
            recipientName: receiver.name,
            otherName: giver.name,
            eventName: event.name,
            eventId,
            token: receiver.token,
            unsubscribeToken: receiver.unsubscribe_token,
            organizerLogoUrl: event.logoUrl,
            organizerAccentColor: event.accentColor,
          });
        case "reminder":
          return sendMatchReminderPair(admin, match, event, organizerName);
        default:
          return { success: false, error: "Unknown email type" };
      }
    },
  });

  if (!result.success) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: result.error ?? "Email resend failed. Please try again later.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    data: { emailType: targetType },
    success: true,
    message: "Email resent successfully.",
  });
}
