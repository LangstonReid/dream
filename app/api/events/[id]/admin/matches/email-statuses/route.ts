import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export interface MatchEmailStatus {
  emailType: string;
  status: string;
  sentAt: string;
  notifyCount: number;
}

export type MatchEmailStatusMap = Record<string, MatchEmailStatus>;

/**
 * Returns the latest email_log entry for every non-deleted match in the event,
 * keyed by matchId. Used by the admin Match Panel to render a "last email"
 * status badge per row and decide whether to show a Resend button.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchEmailStatusMap>>> {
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

  // Auth: organizer or super_admin
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", user.id)
      .single<{ user_role: string }>(),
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

  // Pull every email_log row for matches in this event, then collapse to the
  // latest per matchId on the server side. We do this in two steps to keep the
  // SQL portable.
  const { data: matchRows } = await admin
    .from("matches")
    .select("id")
    .eq("event_id", eventId)
    .neq("status", "deleted");

  const matchIds = (matchRows ?? []).map((m: { id: string }) => m.id);
  if (matchIds.length === 0) {
    return NextResponse.json({ data: {}, success: true });
  }

  const { data: logRows, error: logError } = await admin
    .from("email_log")
    .select("match_id, email_type, status, sent_at")
    .in("match_id", matchIds)
    .order("sent_at", { ascending: false })
    .returns<
      {
        match_id: string;
        email_type: string;
        status: string;
        sent_at: string;
      }[]
    >();

  if (logError) {
    return NextResponse.json(
      { data: null, success: false, message: logError.message },
      { status: 500 },
    );
  }

  // Count all sends per match, and keep the latest row for status display.
  const counts: Record<string, number> = {};
  const map: MatchEmailStatusMap = {};
  for (const row of logRows ?? []) {
    counts[row.match_id] = (counts[row.match_id] ?? 0) + 1;
    if (!map[row.match_id]) {
      map[row.match_id] = {
        emailType: row.email_type,
        status: row.status,
        sentAt: row.sent_at,
        notifyCount: 0,
      };
    }
  }
  for (const matchId of Object.keys(map)) {
    map[matchId].notifyCount = counts[matchId] ?? 0;
  }

  return NextResponse.json({ data: map, success: true });
}
