import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { matchesService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import type { Match } from "@/types/entities";

export interface AdminMatch {
  id: string;
  eventId: string;
  eventName: string;
  tenantId: string | null;
  giverName: string;
  receiverName: string;
  direction: string;
  status: string;
  createdAt: string;
}

// ─── GET — all matches cross-tenant ──────────────────────────────────────────

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminMatch[]>>> {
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

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .single<{ user_role: string }>();

  if (profile?.user_role !== "super_admin") {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  const [matchesRes, eventsRes, attendeesRes] = await Promise.all([
    admin
      .from("matches")
      .select(
        "id, event_id, tenant_id, attendee_a_id, attendee_b_id, direction, status, created_at",
      )
      .neq("status", "deleted")
      .order("created_at", { ascending: false }),
    admin.from("events").select("id, name"),
    admin
      .from("event_attendees")
      .select("id, name, attendee_profiles(full_name)"),
  ]);

  const eventMap = new Map(
    ((eventsRes.data ?? []) as Array<{ id: string; name: string }>).map((e) => [
      e.id,
      e.name,
    ]),
  );

  const attendeeMap = new Map(
    (
      (attendeesRes.data ?? []) as Array<{
        id: string;
        name: string;
        attendee_profiles?:
          | Array<{ full_name: string }>
          | { full_name: string }
          | null;
      }>
    ).map((a) => {
      const ap = Array.isArray(a.attendee_profiles)
        ? a.attendee_profiles[0]
        : a.attendee_profiles;
      return [a.id, ap?.full_name ?? a.name];
    }),
  );

  const result: AdminMatch[] = (matchesRes.data ?? []).map(
    (m: {
      id: string;
      event_id: string;
      tenant_id: string | null;
      attendee_a_id: string | null;
      attendee_b_id: string | null;
      direction: string;
      status: string;
      created_at: string;
    }) => {
      // direction 'a_gives_b': a is giver, b is receiver
      const giverName = m.attendee_a_id
        ? (attendeeMap.get(m.attendee_a_id) ?? "Unknown")
        : "Unknown";
      const receiverName = m.attendee_b_id
        ? (attendeeMap.get(m.attendee_b_id) ?? "Unknown")
        : "Unknown";
      return {
        id: m.id,
        eventId: m.event_id,
        eventName: eventMap.get(m.event_id) ?? "",
        tenantId: m.tenant_id,
        giverName,
        receiverName,
        direction: m.direction,
        status: m.status,
        createdAt: m.created_at,
      };
    },
  );

  return NextResponse.json({ data: result, success: true });
}

// ─── POST — create a match (super admin) ─────────────────────────────────────

interface CreateMatchBody {
  eventId: string;
  giverAttendeeId: string;
  receiverAttendeeId: string;
}

export async function POST(
  request: NextRequest,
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

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .single<{ user_role: string }>();

  if (profile?.user_role !== "super_admin") {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const body = (await request.json()) as Partial<CreateMatchBody>;

  // Field-level validation — return specific messages per spec
  if (!body.eventId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Please select an event.",
        field: "event",
      },
      { status: 400 },
    );
  }
  if (!body.giverAttendeeId) {
    return NextResponse.json(
      { data: null, success: false, message: "Required.", field: "giver" },
      { status: 400 },
    );
  }
  if (!body.receiverAttendeeId) {
    return NextResponse.json(
      { data: null, success: false, message: "Required.", field: "receiver" },
      { status: 400 },
    );
  }
  if (body.giverAttendeeId === body.receiverAttendeeId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Giver and Receiver cannot be the same person.",
        field: "receiver",
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Fetch event (need tenantId)
  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, tenant_id")
    .eq("id", body.eventId)
    .single<{ id: string; tenant_id: string | null }>();

  if (eventError || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found." },
      { status: 404 },
    );
  }

  // Duplicate check — both orderings
  const { data: existing } = await admin
    .from("matches")
    .select("id")
    .eq("event_id", body.eventId)
    .neq("status", "deleted")
    .or(
      `and(attendee_a_id.eq.${body.giverAttendeeId},attendee_b_id.eq.${body.receiverAttendeeId}),` +
        `and(attendee_a_id.eq.${body.receiverAttendeeId},attendee_b_id.eq.${body.giverAttendeeId})`,
    );

  if (existing && existing.length > 0) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          "A match between these two attendees already exists in this event.",
        field: "form",
      },
      { status: 409 },
    );
  }

  const { data, error } = await matchesService.createAttendeeMatch(admin, {
    eventId: body.eventId,
    tenantId: event.tenant_id ?? "",
    attendeeAId: body.giverAttendeeId,
    attendeeBId: body.receiverAttendeeId,
    direction: "a_gives_b",
  });

  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Match could not be created. Please try again.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ data, success: true }, { status: 201 });
}
