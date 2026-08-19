import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { matchesService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { Match } from "@/types/entities";

export interface AdminMatch {
  id: string;
  eventId: string;
  eventName: string;
  tenantId: string | null;
  giverAttendeeId: string | null;
  receiverAttendeeId: string | null;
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
      const giverAttendeeId =
        m.direction === "a_gives_b" ? m.attendee_a_id : m.attendee_b_id;
      const receiverAttendeeId =
        m.direction === "a_gives_b" ? m.attendee_b_id : m.attendee_a_id;
      const giverName = giverAttendeeId
        ? (attendeeMap.get(giverAttendeeId) ?? "Unknown attendee")
        : "Unknown attendee";
      const receiverName = receiverAttendeeId
        ? (attendeeMap.get(receiverAttendeeId) ?? "Unknown attendee")
        : "Unknown attendee";
      return {
        id: m.id,
        eventId: m.event_id,
        eventName: eventMap.get(m.event_id) ?? "",
        tenantId: m.tenant_id,
        giverAttendeeId,
        receiverAttendeeId,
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
  giveId: string;
  dreamId: string;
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
  if (!body.giveId) {
    return NextResponse.json(
      { data: null, success: false, message: "Required.", field: "giver" },
      { status: 400 },
    );
  }
  if (!body.dreamId) {
    return NextResponse.json(
      { data: null, success: false, message: "Required.", field: "receiver" },
      { status: 400 },
    );
  }
  const { data: matchId, error } = await supabase.rpc(
    "create_manual_match_with_feedback",
    {
      p_event_id: body.eventId,
      p_give_id: body.giveId,
      p_dream_id: body.dreamId,
    },
  );

  if (error || !matchId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Match could not be created. Please try again.",
      },
      { status: error?.code === "23505" ? 409 : 500 },
    );
  }
  const result = await matchesService.getMatch(supabase, matchId as string);
  if (!result.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Created match could not be loaded.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { data: result.data, success: true },
    { status: 201 },
  );
}
