import { type NextRequest, NextResponse } from "next/server";

import { activityLogService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

// Only in-product attendee actions that the surveillance feed should capture
// can be logged through this endpoint. Keeps the activity_log from being
// polluted by arbitrary client-side action names.
const ALLOWED_ACTIONS = new Set<string>([
  ACTIVITY_ACTIONS.ATTENDEE_INVITE_CLICKED,
  ACTIVITY_ACTIONS.ATTENDEE_MATCH_OPENED,
  ACTIVITY_ACTIONS.ATTENDEE_CONTACT_COPIED,
  ACTIVITY_ACTIONS.ATTENDEE_CONNECTED,
]);

// Actions that should be recorded at most once per attendee (or per
// attendee+match when a matchId is provided). Idempotent — a duplicate call
// returns success=true without inserting a row.
const DEDUPED_ACTIONS = new Set<string>([
  ACTIVITY_ACTIONS.ATTENDEE_INVITE_CLICKED,
  ACTIVITY_ACTIONS.ATTENDEE_MATCH_OPENED,
  ACTIVITY_ACTIONS.ATTENDEE_CONNECTED,
]);

// Actions whose dedup key includes the matchId from metadata — the same
// attendee can log the action once per match but never twice for the same pair.
const PER_MATCH_DEDUPED_ACTIONS = new Set<string>([
  ACTIVITY_ACTIONS.ATTENDEE_MATCH_OPENED,
  ACTIVITY_ACTIONS.ATTENDEE_CONNECTED,
]);

interface Body {
  token?: string;
  action?: string;
  matchId?: string;
}

/**
 * Token-authed activity logging for attendee-initiated actions surfaced in
 * the repurposed Activity Page (invite clicked, match opened, contact copied).
 * Dedup is server-side so the client can safely fire on every mount.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ logged: boolean }>>> {
  const { eventId } = await params;

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  if (!body.token || !body.action) {
    return NextResponse.json(
      { data: null, success: false, message: "token and action are required." },
      { status: 400 },
    );
  }

  if (!ALLOWED_ACTIONS.has(body.action)) {
    return NextResponse.json(
      { data: null, success: false, message: "Unsupported action." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("id, event_id")
    .eq("event_id", eventId)
    .eq("token", body.token)
    .single<Pick<DbAttendee, "id" | "event_id">>();

  if (!attendee) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Server-side dedup. For match_opened we scope to the specific matchId so
  // opening a different match still logs; for invite_clicked it's a single
  // lifetime event per attendee.
  if (DEDUPED_ACTIONS.has(body.action)) {
    let priorQuery = admin
      .from("activity_log")
      .select("id")
      .eq("event_id", eventId)
      .eq("attendee_id", attendee.id)
      .eq("action", body.action)
      .limit(1);

    if (PER_MATCH_DEDUPED_ACTIONS.has(body.action) && body.matchId) {
      priorQuery = priorQuery.contains("metadata", { matchId: body.matchId });
    }

    const { data: prior } = await priorQuery;
    if (prior && prior.length > 0) {
      return NextResponse.json({ data: { logged: false }, success: true });
    }
  }

  const metadata: Record<string, unknown> = {};
  if (body.matchId) metadata.matchId = body.matchId;

  const { error } = await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: body.action,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  });

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: { logged: true }, success: true });
}
