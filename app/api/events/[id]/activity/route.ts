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

export interface EventActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actorName: string | null;
  actorEmail: string | null;
  actorKind: "organizer" | "attendee" | "system";
}

interface RawActivityRow {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  user_id: string | null;
  attendee_id: string | null;
}

const ACTIVITY_LIMIT = 50;

/**
 * Per-event activity feed. Returns the latest N activity_log rows for one
 * event, optionally filtered by action name. Joins actor identity from
 * users_profiles (organizers) or event_attendees (attendees) so the UI can
 * show "Jane Smith, match accepted" without a second round-trip.
 *
 * Auth: event organizer OR super_admin. Mirrors the auth pattern used by
 * /api/events/[id]/stats.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<EventActivityItem[]>>> {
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
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const actionFilter = searchParams.get("action");

  const admin = createAdminClient();

  let query = admin
    .from("activity_log")
    .select("id, action, metadata, created_at, user_id, attendee_id")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(ACTIVITY_LIMIT);

  if (actionFilter) {
    query = query.eq("action", actionFilter);
  }

  const { data, error } = await query.returns<RawActivityRow[]>();

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const rows = data ?? [];

  // Batched actor lookups, collect distinct ids, fetch in one round-trip each.
  const userIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter((id): id is string => !!id)),
  );
  const attendeeIds = Array.from(
    new Set(rows.map((r) => r.attendee_id).filter((id): id is string => !!id)),
  );

  const [usersRes, attendeesRes] = await Promise.all([
    userIds.length > 0
      ? admin
          .from("users_profiles")
          .select("id, name, email")
          .in("id", userIds)
          .returns<{ id: string; name: string | null; email: string }[]>()
      : Promise.resolve({ data: [] }),
    attendeeIds.length > 0
      ? admin
          .from("event_attendees")
          .select("id, name, email")
          .in("id", attendeeIds)
          .returns<{ id: string; name: string; email: string }[]>()
      : Promise.resolve({ data: [] }),
  ]);

  const userMap = new Map(
    (usersRes.data ?? []).map((u) => [
      u.id,
      { name: u.name ?? u.email, email: u.email },
    ]),
  );
  const attendeeMap = new Map(
    (attendeesRes.data ?? []).map((a) => [
      a.id,
      { name: a.name, email: a.email },
    ]),
  );

  const items: EventActivityItem[] = rows.map((row) => {
    let actorName: string | null = null;
    let actorEmail: string | null = null;
    let actorKind: EventActivityItem["actorKind"] = "system";

    if (row.user_id) {
      const u = userMap.get(row.user_id);
      actorName = u?.name ?? null;
      actorEmail = u?.email ?? null;
      actorKind = "organizer";
    } else if (row.attendee_id) {
      const a = attendeeMap.get(row.attendee_id);
      actorName = a?.name ?? null;
      actorEmail = a?.email ?? null;
      actorKind = "attendee";
    }

    return {
      id: row.id,
      action: row.action,
      metadata: row.metadata,
      createdAt: row.created_at,
      actorName,
      actorEmail,
      actorKind,
    };
  });

  return NextResponse.json({ data: items, success: true });
}
