import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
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

  const { data: attendeeRows, error: attendeesError } = await db
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true })
    .returns<DbAttendee[]>();

  if (attendeesError || !attendeeRows) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to fetch attendees" },
      { status: 500 },
    );
  }

  const attendeeIds = attendeeRows.map((attendee) => attendee.id);
  const { data: profileRows, error: profilesError } = attendeeIds.length
    ? await db
        .from("attendee_profiles")
        .select("attendee_id, photo_url")
        .eq("event_id", eventId)
        .in("attendee_id", attendeeIds)
        .returns<Array<Pick<DbAttendeeProfile, "attendee_id" | "photo_url">>>()
    : { data: [], error: null };

  if (profilesError) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to fetch profiles" },
      { status: 500 },
    );
  }

  const photoUrlByAttendeeId = new Map(
    (profileRows ?? []).map((profile) => [
      profile.attendee_id,
      profile.photo_url,
    ]),
  );

  const results = await Promise.all(
    attendeeRows.map(async (row) => {
      const [dreamsRes, givesRes] = await Promise.all([
        db
          .from("dreams")
          .select("*")
          .eq("attendee_id", row.id)
          .order("created_at", { ascending: false })
          .returns<DbDream[]>(),
        db
          .from("gives")
          .select("*")
          .eq("attendee_id", row.id)
          .order("created_at", { ascending: false })
          .returns<DbGive[]>(),
      ]);

      return {
        attendee: {
          ...toAttendee(row),
          photoUrl: photoUrlByAttendeeId.get(row.id) ?? null,
        },
        dreams: (dreamsRes.data ?? []).map(toDream),
        gives: (givesRes.data ?? []).map(toGive),
      };
    }),
  );

  return NextResponse.json({ data: results, success: true });
}
