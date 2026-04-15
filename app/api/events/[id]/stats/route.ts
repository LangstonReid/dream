import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventsService } from "@/lib/services";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export interface EventStats {
  invitesSent: number;
  matchesCreated: number;
  contactReveals: number;
  acceptances: number;
  pendingSuggestions: number;
}

/**
 * Per-event analytics. Returns four engagement counts:
 *   - invitesSent     = email_log rows for this event's attendees with
 *                       email_type='attendee_invitation' AND status='sent'
 *   - matchesCreated  = matches.event_id = X AND status != 'deleted'
 *   - contactReveals  = matches.event_id = X AND status = 'unlocked'
 *   - acceptances     = matches.event_id = X AND status IN ('accepted','unlocked')
 *
 * Auth: event organizer OR super_admin. Uses the service-role admin client for
 * the actual counts so RLS doesn't matter — the auth gate above is the only
 * check.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<EventStats>>> {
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

  if (eventResult.error || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (event.organizerId !== user.id && !isSuperAdmin) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  // Resolve attendee ids first — invites are joined via attendee_id, not event_id.
  const { data: attendeeRows } = await admin
    .from("event_attendees")
    .select("id")
    .eq("event_id", eventId)
    .returns<{ id: string }[]>();
  const attendeeIds = (attendeeRows ?? []).map((r) => r.id);

  // Run all counts in parallel. Each uses head=true so no rows are pulled.
  const [
    matchesCreatedRes,
    contactRevealsRes,
    acceptancesRes,
    invitesSentRes,
    pendingSuggestionsRes,
  ] = await Promise.all([
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "deleted"),
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "unlocked"),
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .in("status", ["accepted", "unlocked"]),
    attendeeIds.length === 0
      ? Promise.resolve({ count: 0 })
      : admin
          .from("email_log")
          .select("id", { count: "exact", head: true })
          .eq("email_type", "attendee_invitation")
          .eq("status", "sent")
          .in("attendee_id", attendeeIds),
    admin
      .from("match_suggestions")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "pending_review"),
  ]);

  const stats: EventStats = {
    invitesSent: invitesSentRes.count ?? 0,
    matchesCreated: matchesCreatedRes.count ?? 0,
    contactReveals: contactRevealsRes.count ?? 0,
    acceptances: acceptancesRes.count ?? 0,
    pendingSuggestions: pendingSuggestionsRes.count ?? 0,
  };

  return NextResponse.json({ data: stats, success: true });
}
