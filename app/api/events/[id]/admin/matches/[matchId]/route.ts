import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { sendMatchDeletedEmail } from "@/lib/email/send-match-deleted";
import {
  activityLogService,
  eventsService,
  matchesService,
} from "@/lib/services";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { Event, Match, MatchStatus } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

type AuthResult =
  | { ok: false; error: string; status: 401 | 403 | 404 }
  | { ok: true; admin: SupabaseClient; event: Event; match: Match };

async function authorizeOrganizerOrSuperAdmin(
  supabase: ReturnType<typeof createClient>,
  eventId: string,
  matchId: string,
  userId: string,
): Promise<AuthResult> {
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", userId)
      .single<{ user_role: string }>(),
  ]);

  const event = eventResult.data;
  if (eventResult.error || !event) {
    return { ok: false, error: "Event not found", status: 404 };
  }

  const isSuperAdmin = profileResult.data?.user_role === "super_admin";
  if (!isSuperAdmin && !(await isEventOrganizer(userId, event))) {
    return { ok: false, error: "Forbidden", status: 403 };
  }

  // Use the admin client for the match read so super_admin cross-tenant works.
  const admin = createAdminClient();
  const { data: match, error: matchError } = await matchesService.getMatch(
    admin,
    matchId,
  );
  if (matchError || !match)
    return { ok: false, error: "Match not found", status: 404 };
  if (match.eventId !== eventId)
    return { ok: false, error: "Match not found", status: 404 };

  return { ok: true, admin, event, match };
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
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
  const auth = await authorizeOrganizerOrSuperAdmin(
    supabase,
    eventId,
    matchId,
    user.id,
  );
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status },
    );
  }

  const { status } = (await request.json()) as { status?: MatchStatus };
  // Only `deleted` is allowed via PATCH on this route. All other transitions go
  // through dedicated endpoints (notify, attendee respond) so the state machine
  // always has a single owner per transition.
  if (status !== "deleted") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.invalidTransition,
      },
      { status: 400 },
    );
  }

  const fromStatus = auth.match.status;
  const { data, error } = await matchesService.transitionStatus(
    auth.admin,
    matchId,
    "deleted",
  );
  if (error || !data) {
    const httpStatus =
      error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      { data: null, success: false, message: error ?? "Update failed" },
      { status: httpStatus },
    );
  }

  await activityLogService.logActivity(auth.admin, {
    eventId,
    userId: user.id,
    action: "match.deleted",
    metadata: { matchId, fromStatus },
  });

  // Best-effort: notify both attendees if the match was already past pending.
  await dispatchDeletionEmails(auth.admin, auth.match, fromStatus, user.id);

  return NextResponse.json({
    data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchDeleted,
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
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
  const auth = await authorizeOrganizerOrSuperAdmin(
    supabase,
    eventId,
    matchId,
    user.id,
  );
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status },
    );
  }

  const fromStatus = auth.match.status;
  const { data, error } = await matchesService.transitionStatus(
    auth.admin,
    matchId,
    "deleted",
  );
  if (error || !data) {
    const httpStatus =
      error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      { data: null, success: false, message: error ?? "Delete failed" },
      { status: httpStatus },
    );
  }

  await activityLogService.logActivity(auth.admin, {
    eventId,
    userId: user.id,
    action: "match.deleted",
    metadata: { matchId, fromStatus },
  });

  // Best-effort: notify both attendees if the match was already past pending.
  await dispatchDeletionEmails(auth.admin, auth.match, fromStatus, user.id);

  return NextResponse.json({
    data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchDeleted,
  });
}

/**
 * Send the "your match was removed" email to both giver and receiver. Only
 * fires when the match was already past pending, there's no point notifying
 * about a match that was never visible to the attendees in the first place.
 *
 * Each side is logged independently as `match_deleted` so the admin UI can
 * show success/failure per recipient. The orchestrator's per-(matchId, type)
 * dedup means a re-delete (impossible by state machine, but defensive) would
 * be a no-op.
 *
 * Best-effort, failures are persisted to email_log via the orchestrator and
 * never throw, so the response always returns success to the admin.
 */
async function dispatchDeletionEmails(
  admin: SupabaseClient,
  match: Match,
  fromStatus: MatchStatus,
  userId: string,
): Promise<void> {
  if (
    fromStatus !== "notified" &&
    fromStatus !== "accepted" &&
    fromStatus !== "unlocked"
  ) {
    return;
  }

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
      .select("name")
      .eq("id", match.eventId)
      .single<{ name: string }>(),
  ]);

  const giver = giverRes.data;
  const receiver = receiverRes.data;
  const event = eventRes.data;
  if (!giver || !receiver || !event) return;

  await orchestrateEmailSend(admin, {
    userId,
    matchId: match.id,
    emailType: "match_deleted",
    send: async () => {
      const [g, r] = await Promise.all([
        sendMatchDeletedEmail({
          to: giver.notification_email ?? giver.email,
          recipientName: giver.name,
          eventName: event.name,
          eventId: match.eventId,
          token: giver.token,
          unsubscribeToken: giver.unsubscribe_token,
        }),
        sendMatchDeletedEmail({
          to: receiver.notification_email ?? receiver.email,
          recipientName: receiver.name,
          eventName: event.name,
          eventId: match.eventId,
          token: receiver.token,
          unsubscribeToken: receiver.unsubscribe_token,
        }),
      ]);
      if (g.success && r.success) return { success: true };
      return {
        success: false,
        error: g.error ?? r.error ?? "Match deletion notification failed",
      };
    },
  });
}
