import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { activityLogService, eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
} from "@/types/database";
import type { Attendee, Dream, Give } from "@/types/entities";
import {
  ACTIVITY_ACTIONS,
  toAttendee,
  toDream,
  toGive,
} from "@/types/entities";

export interface AttendeeProfileSummary {
  occupation: string;
  personalLink: string | null;
  photoUrl: string | null;
}

export interface AttendeeDetail {
  attendee: Attendee;
  /** What the attendee wrote about themselves; null until they finish onboarding. */
  profile: AttendeeProfileSummary | null;
  dreams: Dream[];
  gives: Give[];
}

interface RouteParams {
  params: Promise<{ id: string; attendeeId: string }>;
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<null>>> {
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

  const { id: eventId, attendeeId } = await params;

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
  if (!(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  // Snapshot attendee details for the activity log before the row is gone.
  const { data: snapshot } = await supabase
    .from("event_attendees")
    .select("id, name, email")
    .eq("id", attendeeId)
    .eq("event_id", eventId)
    .single<{ id: string; name: string; email: string }>();

  // Remove email_log entries for this attendee before deletion to avoid
  // check constraint violation (email_log_recipient_present requires at least
  // one of user_id or attendee_id to be NOT NULL, and ON DELETE SET NULL
  // would set attendee_id to NULL on rows where user_id is already NULL).
  const admin = createAdminClient();
  await admin.from("email_log").delete().eq("attendee_id", attendeeId);

  const { error } = await supabase
    .from("event_attendees")
    .delete()
    .eq("id", attendeeId)
    .eq("event_id", eventId);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_DELETED,
    metadata: {
      attendeeId,
      name: snapshot?.name,
      email: snapshot?.email,
    },
  });

  return NextResponse.json({ data: null, success: true });
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AttendeeDetail>>> {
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

  const { id: eventId, attendeeId } = await params;

  // Verify event exists and caller is the organizer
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
  if (!(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  // Fetch attendee
  const { data: attendeeRow, error: attendeeError } = await supabase
    .from("event_attendees")
    .select("*")
    .eq("id", attendeeId)
    .eq("event_id", eventId)
    .single<DbAttendee>();

  if (attendeeError || !attendeeRow) {
    return NextResponse.json(
      { data: null, success: false, message: "Attendee not found" },
      { status: 404 },
    );
  }

  // Fetch the profile, dreams and gives by attendee_id in parallel
  const [profileRes, dreamsRes, givesRes] = await Promise.all([
    supabase
      .from("attendee_profiles")
      .select("occupation, personal_link, photo_url")
      .eq("attendee_id", attendeeId)
      .eq("event_id", eventId)
      .maybeSingle<
        Pick<DbAttendeeProfile, "occupation" | "personal_link" | "photo_url">
      >(),
    supabase
      .from("dreams")
      .select("*")
      .eq("attendee_id", attendeeId)
      .order("created_at", { ascending: false })
      .returns<DbDream[]>(),
    supabase
      .from("gives")
      .select("*")
      .eq("attendee_id", attendeeId)
      .order("created_at", { ascending: false })
      .returns<DbGive[]>(),
  ]);

  return NextResponse.json({
    data: {
      attendee: toAttendee(attendeeRow),
      profile: profileRes.data
        ? {
            occupation: profileRes.data.occupation,
            personalLink: profileRes.data.personal_link,
            photoUrl: profileRes.data.photo_url,
          }
        : null,
      dreams: (dreamsRes.data ?? []).map(toDream),
      gives: (givesRes.data ?? []).map(toGive),
    },
    success: true,
  });
}
