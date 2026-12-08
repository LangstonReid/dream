import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
} from "@/types/database";
import type { AttendeeWithDetails } from "@/types/entities";
import { toAttendee, toDream, toGive } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Rows keyed by attendee, each list keeping the order the rows came in. */
function groupBy<T extends { attendee_id: string | null }>(
  rows: T[],
): Map<string, T[]> {
  const byAttendee = new Map<string, T[]>();
  for (const row of rows) {
    if (!row.attendee_id) continue;
    const list = byAttendee.get(row.attendee_id);
    if (list) list.push(row);
    else byAttendee.set(row.attendee_id, [row]);
  }
  return byAttendee;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AttendeeWithDetails[]>>> {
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

  const { data: event, error: eventError } = await eventsService.getEvent(
    supabase,
    eventId,
  );
  if (eventError || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  let isSuperAdmin = false;
  if (!(await isEventOrganizer(user.id, event))) {
    // Allow super_admin to access any event's attendees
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
    isSuperAdmin = true;
  }

  // Super admins need the admin client to bypass RLS
  const db = isSuperAdmin ? createAdminClient() : supabase;

  // Everything is read by event, a page of 1,000 rows at a time. Filtering by
  // a list of attendee ids puts every id in the request address, which the
  // gateway refuses above a few hundred attendees, and a query per attendee
  // would make thousands of requests for one page.
  const attendeesRes = await fetchAllRows<DbAttendee>((from, to) =>
    db
      .from("event_attendees")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
      .order("id")
      .range(from, to)
      .returns<DbAttendee[]>(),
  );

  if (attendeesRes.error) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to fetch attendees" },
      { status: 500 },
    );
  }
  const attendeeRows = attendeesRes.data;

  const [profilesRes, dreamsRes, givesRes] = await Promise.all([
    fetchAllRows<Pick<DbAttendeeProfile, "attendee_id" | "photo_url">>(
      (from, to) =>
        db
          .from("attendee_profiles")
          .select("attendee_id, photo_url")
          .eq("event_id", eventId)
          .order("id")
          .range(from, to)
          .returns<
            Array<Pick<DbAttendeeProfile, "attendee_id" | "photo_url">>
          >(),
    ),
    fetchAllRows<DbDream>((from, to) =>
      db
        .from("dreams")
        .select("*")
        .eq("event_id", eventId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
        .returns<DbDream[]>(),
    ),
    fetchAllRows<DbGive>((from, to) =>
      db
        .from("gives")
        .select("*")
        .eq("event_id", eventId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
        .returns<DbGive[]>(),
    ),
  ]);

  if (profilesRes.error) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to fetch profiles" },
      { status: 500 },
    );
  }
  if (dreamsRes.error || givesRes.error) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to fetch attendees" },
      { status: 500 },
    );
  }

  const photoUrlByAttendeeId = new Map(
    profilesRes.data.map((profile) => [profile.attendee_id, profile.photo_url]),
  );
  const dreamsByAttendee = groupBy(dreamsRes.data);
  const givesByAttendee = groupBy(givesRes.data);

  const results = attendeeRows.map((row) => ({
    attendee: {
      ...toAttendee(row),
      photoUrl: photoUrlByAttendeeId.get(row.id) ?? null,
    },
    dreams: (dreamsByAttendee.get(row.id) ?? []).map(toDream),
    gives: (givesByAttendee.get(row.id) ?? []).map(toGive),
  }));

  return NextResponse.json({ data: results, success: true });
}
