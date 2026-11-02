import { after, type NextRequest, NextResponse } from "next/server";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { notifyMatchAccepted } from "@/lib/email/organizer-notifications";
import { sendCelebratoryEmail } from "@/lib/email/send-celebratory";
import { sendContactRevealEmail } from "@/lib/email/send-contact-reveal";
import { activityLogService, matchesService } from "@/lib/services";
import { orchestrateMatchEmail } from "@/lib/services/match-emails.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import { logPersonActivity } from "@/lib/services/person-activity";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbMatch } from "@/types/database";
import { ACTIVITY_ACTIONS, type Match, toMatch } from "@/types/entities";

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

  if (body.action !== "accept" && body.action !== "decline") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "action (accept|decline) is required",
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: attendee } = await findAttendeeRow(
    eventId,
    getAttendeeToken(request, eventId, body.token),
  );

  if (!attendee || !attendee.onboarding_completed) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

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

  // Either person in the match may respond. Contact details are shared only
  // after both have accepted.
  const isA = match.attendeeAId === attendee.id;
  const isB = match.attendeeBId === attendee.id;
  if (!isA && !isB) {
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

  // accept
  const myAcceptedAt = isA ? match.acceptedByAAt : match.acceptedByBAt;
  const theirAcceptedAt = isA ? match.acceptedByBAt : match.acceptedByAAt;

  if (myAcceptedAt) {
    // Idempotent: already accepted on this side.
    return NextResponse.json({
      data: match,
      success: true,
      message:
        match.status === "unlocked"
          ? MATCH_STATE_MESSAGES.matchAccepted
          : MATCH_STATE_MESSAGES.waitingForOther,
    });
  }

  if (match.status !== "notified" && match.status !== "accepted") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.invalidTransition,
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const bothAccepted = Boolean(theirAcceptedAt);
  const nextStatus = bothAccepted ? "unlocked" : "accepted";
  const patch: Record<string, unknown> = {
    status: nextStatus,
    responded_at: now,
    [isA ? "accepted_by_a_at" : "accepted_by_b_at"]: now,
  };
  if (bothAccepted) patch.unlocked_at = now;

  const { data: updatedRow, error: updateError } = await admin
    .from("matches")
    .update(patch)
    .eq("id", matchId)
    .eq("status", match.status)
    .select()
    .maybeSingle();

  if (updateError || !updatedRow) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: updateError?.message ?? MATCH_STATE_MESSAGES.invalidTransition,
      },
      { status: updateError ? 500 : 409 },
    );
  }
  const updated = toMatch(updatedRow as DbMatch);

  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.MATCH_ACCEPTED,
    metadata: { matchId, bothAccepted },
  });
  const otherAttendeeId = isA ? match.attendeeBId : match.attendeeAId;
  await logPersonActivity(admin, {
    attendeeId: attendee.id,
    eventId,
    kind: "accepted",
    otherAttendeeId,
  });
  // Tell the event's organizers, if they asked to hear about it.
  after(() =>
    notifyMatchAccepted({
      eventId,
      matchId,
      acceptedByAttendeeId: attendee.id,
      otherAttendeeId,
      bothAccepted,
    }),
  );
  if (bothAccepted) {
    await Promise.all([
      logPersonActivity(admin, {
        attendeeId: attendee.id,
        eventId,
        kind: "introduced",
        otherAttendeeId,
      }),
      logPersonActivity(admin, {
        attendeeId: otherAttendeeId,
        eventId,
        kind: "introduced",
        otherAttendeeId: attendee.id,
      }),
    ]);
  }

  if (!bothAccepted) {
    return NextResponse.json({
      data: updated,
      success: true,
      message: MATCH_STATE_MESSAGES.waitingForOther,
    });
  }

  const unlockResult = { data: updated };

  // Activity log: contact info was revealed (paired with match acceptance, // separate audit signal so the analytics dashboard can count reveals
  // distinctly from acceptances).
  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.CONTACT_REVEALED,
    metadata: { matchId },
  });

  // Lifecycle emails, fire-and-log. Failures are persisted to email_log so the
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
      }>(),
    admin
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
          unsubscribeToken: giver.unsubscribe_token,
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
          unsubscribeToken: receiver.unsubscribe_token,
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
        unsubscribeToken: receiver.unsubscribe_token,
        organizerLogoUrl: event.logo_url,
        organizerAccentColor: event.accent_color,
      }),
  });
}
