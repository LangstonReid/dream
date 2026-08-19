import { NextResponse, type NextRequest } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { activityLogService, matchesService } from "@/lib/services";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { orchestrateMatchEmail } from "@/lib/services/match-emails.service";
import { sendContactRevealEmail } from "@/lib/email/send-contact-reveal";
import { sendCelebratoryEmail } from "@/lib/email/send-celebratory";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS, type Match } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
}

interface RespondBody {
  token?: string;
  action?: "accept" | "decline";
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const { eventId, matchId } = await params;
  const body = (await request.json()) as RespondBody;

  if (!body.token || (body.action !== "accept" && body.action !== "decline")) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "token and action (accept|decline) are required",
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Token-authenticate the caller
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", body.token)
    .single<DbAttendee>();

  if (!attendee || !attendee.onboarding_completed) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Fetch the match
  const { data: match, error: matchError } = await matchesService.getMatch(
    admin,
    matchId,
  );
  if (matchError || !match || match.eventId !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found" },
      { status: 404 },
    );
  }

  // Only the receiver can accept or decline
  const receiverAttendeeId = getReceiverAttendeeId(match);
  if (!receiverAttendeeId || receiverAttendeeId !== attendee.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  if (body.action === "decline") {
    const { data, error } = await matchesService.transitionStatus(
      admin,
      matchId,
      "declined",
    );
    if (error || !data) {
      const httpStatus =
        error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: error ?? "Failed to decline match.",
        },
        { status: httpStatus },
      );
    }

    await activityLogService.logActivity(admin, {
      eventId,
      attendeeId: attendee.id,
      action: ACTIVITY_ACTIONS.MATCH_DECLINED,
      metadata: { matchId },
    });

    return NextResponse.json({
      data,
      success: true,
      message: MATCH_STATE_MESSAGES.matchDeclined,
    });
  }

  // accept: notified → accepted → unlocked
  const acceptResult = await matchesService.transitionStatus(
    admin,
    matchId,
    "accepted",
  );
  if (acceptResult.error || !acceptResult.data) {
    const httpStatus =
      acceptResult.error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: acceptResult.error ?? "Failed to accept match.",
      },
      { status: httpStatus },
    );
  }

  const unlockResult = await matchesService.transitionStatus(
    admin,
    matchId,
    "unlocked",
  );
  if (unlockResult.error || !unlockResult.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: unlockResult.error ?? "Failed to unlock match.",
      },
      { status: 500 },
    );
  }

  // Activity log: receiver accepted the match
  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.MATCH_ACCEPTED,
    metadata: { matchId },
  });

  // Activity log: contact info was revealed (paired with match acceptance —
  // separate audit signal so the analytics dashboard can count reveals
  // distinctly from acceptances).
  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.CONTACT_REVEALED,
    metadata: { matchId },
  });

  // Lifecycle emails — fire-and-log. Failures are persisted to email_log so the
  // admin UI can surface a Resend button. We never block the receiver's success
  // response on the email outcome.
  await dispatchUnlockEmails(admin, unlockResult.data, eventId);

  return NextResponse.json({
    data: unlockResult.data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchAccepted,
  });
}

/**
 * On unlock, send contact_reveal to BOTH parties and a celebratory follow-up
 * to the receiver. All sends go through the orchestrator (which handles dedup
 * + log + status), and failures are non-blocking from the API caller's POV.
 */
async function dispatchUnlockEmails(
  admin: ReturnType<typeof createAdminClient>,
  match: Match,
  eventId: string,
): Promise<void> {
  const giverAttendeeId = getGiverAttendeeId(match);
  const receiverAttendeeId = getReceiverAttendeeId(match);
  if (!giverAttendeeId || !receiverAttendeeId) return;

  const [giverRes, receiverRes, eventRes] = await Promise.all([
    admin
      .from("event_attendees")
      .select("id, name, email, notification_email, token")
      .eq("id", giverAttendeeId)
      .single<{
        id: string;
        name: string;
        email: string;
        notification_email: string | null;
        token: string;
      }>(),
    admin
      .from("event_attendees")
      .select("id, name, email, notification_email, token")
      .eq("id", receiverAttendeeId)
      .single<{
        id: string;
        name: string;
        email: string;
        notification_email: string | null;
        token: string;
      }>(),
    admin
      .from("events")
      .select("name, organizer_id, logo_url, accent_color")
      .eq("id", eventId)
      .single<{
        name: string;
        organizer_id: string;
        logo_url: string | null;
        accent_color: string | null;
      }>(),
  ]);

  const giver = giverRes.data;
  const receiver = receiverRes.data;
  const event = eventRes.data;
  if (!giver || !receiver || !event) return;

  // contact_reveal → BOTH parties. One orchestrated call so dedup is enforced
  // per (matchId, 'contact_reveal'). The inner send fans out to both recipients
  // with personalized templates and reports failure if either side fails.
  await orchestrateMatchEmail(admin, {
    userId: event.organizer_id,
    matchId: match.id,
    emailType: "contact_reveal",
    send: async () => {
      const [giverSend, receiverSend] = await Promise.all([
        sendContactRevealEmail({
          to: giver.notification_email ?? giver.email,
          recipientName: giver.name,
          otherName: receiver.name,
          otherEmail: receiver.notification_email ?? receiver.email,
          role: "giver",
          eventName: event.name,
          eventId,
          token: giver.token,
          organizerLogoUrl: event.logo_url,
          organizerAccentColor: event.accent_color,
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
          organizerLogoUrl: event.logo_url,
          organizerAccentColor: event.accent_color,
        }),
      ]);
      if (giverSend.success && receiverSend.success) {
        return { success: true };
      }
      return {
        success: false,
        error:
          giverSend.error ?? receiverSend.error ?? "Contact reveal send failed",
      };
    },
  });

  // celebratory → receiver only
  await orchestrateMatchEmail(admin, {
    userId: event.organizer_id,
    matchId: match.id,
    emailType: "celebratory",
    send: () =>
      sendCelebratoryEmail({
        to: receiver.notification_email ?? receiver.email,
        recipientName: receiver.name,
        otherName: giver.name,
        eventName: event.name,
        eventId,
        token: receiver.token,
        organizerLogoUrl: event.logo_url,
        organizerAccentColor: event.accent_color,
      }),
  });
}
