import { NextResponse, type NextRequest } from "next/server";

import { activityLogService, matchesService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS, type Match } from "@/types/entities";

interface RouteParams {
  params: Promise<{ matchId: string }>;
}

interface OutcomeBody {
  token?: string;
  action?: "connected" | "declined";
  note?: string;
}

const MAX_NOTE_LENGTH = 160;

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const { matchId } = await params;
  const body = (await request.json().catch(() => ({}))) as OutcomeBody;

  if (
    !body.token ||
    (body.action !== "connected" && body.action !== "declined")
  ) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "token and action (connected|declined) are required",
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: match, error: matchError } = await matchesService.getMatch(
    admin,
    matchId,
  );
  if (matchError || !match) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found" },
      { status: 404 },
    );
  }

  // Token-authenticate: caller must be one of the two attendees on this match
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", match.eventId)
    .eq("token", body.token)
    .single<DbAttendee>();

  if (
    !attendee ||
    (attendee.id !== match.attendeeAId && attendee.id !== match.attendeeBId)
  ) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  if (body.action === "connected") {
    const note = body.note?.trim().slice(0, MAX_NOTE_LENGTH) ?? null;

    const { data: updated, error } = await admin
      .from("matches")
      .update({ outcome_note: note })
      .eq("id", matchId)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { data: null, success: false, message: "Failed to record outcome." },
        { status: 500 },
      );
    }

    await activityLogService.logActivity(admin, {
      eventId: match.eventId,
      attendeeId: attendee.id,
      action: ACTIVITY_ACTIONS.MATCH_OUTCOME_RECORDED,
      metadata: { matchId, hasNote: !!note },
    });

    const { data: refreshed } = await matchesService.getMatch(admin, matchId);
    return NextResponse.json({ data: refreshed, success: true });
  }

  // declined — silent transition; only valid from a notified-or-later state
  const { data: declined, error: declineError } =
    await matchesService.transitionStatus(admin, matchId, "declined");

  if (declineError || !declined) {
    // If the transition is invalid (e.g. already accepted), don't surface a
    // hard error to the user — just acknowledge and log.
    await activityLogService.logActivity(admin, {
      eventId: match.eventId,
      attendeeId: attendee.id,
      action: ACTIVITY_ACTIONS.MATCH_DECLINED_BY_LINK,
      metadata: { matchId, transitionError: declineError ?? null },
    });
    return NextResponse.json({ data: match, success: true });
  }

  await activityLogService.logActivity(admin, {
    eventId: match.eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.MATCH_DECLINED_BY_LINK,
    metadata: { matchId },
  });

  return NextResponse.json({ data: declined, success: true });
}
