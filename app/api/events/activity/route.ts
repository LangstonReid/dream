import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { getOrganizationId } from "@/lib/auth/event-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

export interface OrganizerActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  eventId: string | null;
  eventName: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorKind: "organizer" | "attendee" | "system";
}

interface RawActivityRow {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  event_id: string | null;
  user_id: string | null;
  attendee_id: string | null;
}

const ACTIVITY_LIMIT = 50;

/**
 * Cross-event activity feed for one organizer. Returns the latest N
 * activity_log rows from every event the caller organizes, joined with event
 * name and actor identity. Used by the home dashboard widget so the organizer
 * sees a single rolled-up stream without picking an event first.
 *
 * Auth: any authenticated user. Returns only rows for events whose
 * `organizer_id = caller`. Super_admin can use the per-event feed or the
 * /admin global feed instead, this endpoint is intentionally scoped.
 */
export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<OrganizerActivityItem[]>>> {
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

  const admin = createAdminClient();

  // Resolve the organizer's events first. We fetch ids + names in one round
  // trip so the response can carry event_name without a second join.
  // The feed covers every event in the organizer's organization (FR-ORG-2).
  const organizationId = await getOrganizationId(user.id);
  const { data: eventRows } = await admin
    .from("events")
    .select("id, name")
    .eq(
      organizationId ? "organization_id" : "organizer_id",
      organizationId ?? user.id,
    )
    .returns<{ id: string; name: string }[]>();

  const events = eventRows ?? [];
  if (events.length === 0) {
    return NextResponse.json({ data: [], success: true });
  }

  const eventIds = events.map((e) => e.id);
  const eventNameById = new Map(events.map((e) => [e.id, e.name]));

  const { data, error } = await admin
    .from("activity_log")
    .select("id, action, metadata, created_at, event_id, user_id, attendee_id")
    .in("event_id", eventIds)
    .order("created_at", { ascending: false })
    .limit(ACTIVITY_LIMIT)
    .returns<RawActivityRow[]>();

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const rows = data ?? [];

  // Batched actor lookups, same pattern as the per-event and admin feeds.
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

  const items: OrganizerActivityItem[] = rows.map((row) => {
    let actorName: string | null = null;
    let actorEmail: string | null = null;
    let actorKind: OrganizerActivityItem["actorKind"] = "system";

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
      eventId: row.event_id,
      eventName: row.event_id
        ? (eventNameById.get(row.event_id) ?? null)
        : null,
      actorName,
      actorEmail,
      actorKind,
    };
  });

  return NextResponse.json({ data: items, success: true });
}
