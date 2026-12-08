import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { getOrganizationId } from "@/lib/auth/event-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

export interface OrganizerEventStat {
  connectionsMade: number;
  suggestionsWaiting: number;
}

export type OrganizerEventStatsMap = Record<string, OrganizerEventStat>;

/**
 * Batch endpoint for the organizer dashboard. Returns per-event counts keyed
 * by event id:
 *   - connectionsMade    = matches.event_id IN (...) AND status IN ('accepted','unlocked')
 *   - suggestionsWaiting = match_suggestions.event_id IN (...) AND status='pending_review'
 *
 * Auth: caller must be the requested organizer OR a super_admin. Uses the
 * service-role admin client for the aggregates so RLS doesn't matter.
 */
export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<OrganizerEventStatsMap>>> {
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

  const organizerId = request.nextUrl.searchParams.get("organizerId");
  if (!organizerId) {
    return NextResponse.json(
      { data: null, success: false, message: "organizerId is required" },
      { status: 400 },
    );
  }

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .single<{ user_role: string }>();
  const isSuperAdmin = profile?.user_role === "super_admin";

  if (user.id !== organizerId && !isSuperAdmin) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  const organizationId = await getOrganizationId(organizerId);
  const { data: eventRows, error: eventsError } = await admin
    .from("events")
    .select("id")
    .eq(
      organizationId ? "organization_id" : "organizer_id",
      organizationId ?? organizerId,
    )
    .returns<{ id: string }[]>();

  if (eventsError) {
    return NextResponse.json(
      { data: null, success: false, message: eventsError.message },
      { status: 500 },
    );
  }

  const eventIds = (eventRows ?? []).map((r) => r.id);
  const stats: OrganizerEventStatsMap = Object.fromEntries(
    eventIds.map((id) => [id, { connectionsMade: 0, suggestionsWaiting: 0 }]),
  );

  if (eventIds.length === 0) {
    return NextResponse.json({ data: stats, success: true });
  }

  const [matchesRes, suggestionsRes] = await Promise.all([
    admin
      .from("matches")
      .select("event_id")
      .in("event_id", eventIds)
      .in("status", ["accepted", "unlocked"])
      .returns<{ event_id: string }[]>(),
    admin
      .from("match_suggestions")
      .select("event_id")
      .in("event_id", eventIds)
      .eq("status", "pending_review")
      .returns<{ event_id: string }[]>(),
  ]);

  for (const row of matchesRes.data ?? []) {
    const bucket = stats[row.event_id];
    if (bucket) bucket.connectionsMade += 1;
  }
  for (const row of suggestionsRes.data ?? []) {
    const bucket = stats[row.event_id];
    if (bucket) bucket.suggestionsWaiting += 1;
  }

  return NextResponse.json({ data: stats, success: true });
}
