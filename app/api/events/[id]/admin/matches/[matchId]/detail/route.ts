import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

export interface MatchDetailResponse {
  match: {
    id: string;
    status: string;
    direction: string;
    createdAt: string;
    notifiedAt: string | null;
    respondedAt: string | null;
    unlockedAt: string | null;
    dreamId: string | null;
    giveId: string | null;
  };
  giver: AttendeeSnapshot;
  receiver: AttendeeSnapshot;
  dream: SubmissionSnapshot | null;
  give: SubmissionSnapshot | null;
}

interface AttendeeSnapshot {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  occupation: string | null;
  photoUrl: string | null;
}

interface SubmissionSnapshot {
  id: string;
  description: string;
  category: string | null;
}

/**
 * Returns everything the organizer "match detail" modal needs in a single
 * round-trip: both sides' profiles + the dream/give exchange. Auth gates
 * are organizer (must own the event) OR super_admin.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchDetailResponse>>> {
  const { id: eventId, matchId } = await params;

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

  const { data: event } = await eventsService.getEvent(supabase, eventId);
  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .single<{ user_role: string }>();
  const isSuperAdmin = profile?.user_role === "super_admin";

  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  const { data: matchRow } = await admin
    .from("matches")
    .select(
      "id, status, direction, created_at, notified_at, responded_at, unlocked_at, attendee_a_id, attendee_b_id, dream_id, give_id, event_id",
    )
    .eq("id", matchId)
    .single<{
      id: string;
      status: string;
      direction: string;
      created_at: string;
      notified_at: string | null;
      responded_at: string | null;
      unlocked_at: string | null;
      attendee_a_id: string | null;
      attendee_b_id: string | null;
      dream_id: string | null;
      give_id: string | null;
      event_id: string;
    }>();

  if (!matchRow || matchRow.event_id !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found" },
      { status: 404 },
    );
  }

  const giverAttendeeId =
    matchRow.direction === "a_gives_b"
      ? matchRow.attendee_a_id
      : matchRow.attendee_b_id;
  const receiverAttendeeId =
    matchRow.direction === "a_gives_b"
      ? matchRow.attendee_b_id
      : matchRow.attendee_a_id;

  if (!giverAttendeeId || !receiverAttendeeId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Match is missing attendee references.",
      },
      { status: 422 },
    );
  }

  const ids = [giverAttendeeId, receiverAttendeeId];

  const [attendeeRowsRes, profileRowsRes, dreamRes, giveRes] =
    await Promise.all([
      admin
        .from("event_attendees")
        .select("id, name, email")
        .in("id", ids)
        .returns<Array<{ id: string; name: string; email: string }>>(),
      admin
        .from("attendee_profiles")
        .select("attendee_id, occupation, phone, photo_url")
        .in("attendee_id", ids)
        .returns<
          Array<{
            attendee_id: string;
            occupation: string | null;
            phone: string | null;
            photo_url: string | null;
          }>
        >(),
      matchRow.dream_id
        ? admin
            .from("dreams")
            .select("id, description, category")
            .eq("id", matchRow.dream_id)
            .maybeSingle<{
              id: string;
              description: string;
              category: string | null;
            }>()
        : Promise.resolve({ data: null }),
      matchRow.give_id
        ? admin
            .from("gives")
            .select("id, description, category")
            .eq("id", matchRow.give_id)
            .maybeSingle<{
              id: string;
              description: string;
              category: string | null;
            }>()
        : Promise.resolve({ data: null }),
    ]);

  const attendeeMap = new Map(
    (attendeeRowsRes.data ?? []).map((a) => [a.id, a]),
  );
  const profileMap = new Map(
    (profileRowsRes.data ?? []).map((p) => [p.attendee_id, p]),
  );

  function snapshot(id: string): AttendeeSnapshot {
    const a = attendeeMap.get(id);
    const p = profileMap.get(id);
    return {
      id,
      name: a?.name ?? "Unknown",
      email: a?.email ?? "",
      phone: p?.phone ?? null,
      occupation: p?.occupation ?? null,
      photoUrl: p?.photo_url ?? null,
    };
  }

  return NextResponse.json({
    data: {
      match: {
        id: matchRow.id,
        status: matchRow.status,
        direction: matchRow.direction,
        createdAt: matchRow.created_at,
        notifiedAt: matchRow.notified_at,
        respondedAt: matchRow.responded_at,
        unlockedAt: matchRow.unlocked_at,
        dreamId: matchRow.dream_id,
        giveId: matchRow.give_id,
      },
      giver: snapshot(giverAttendeeId),
      receiver: snapshot(receiverAttendeeId),
      dream: dreamRes.data
        ? {
            id: dreamRes.data.id,
            description: dreamRes.data.description,
            category: dreamRes.data.category,
          }
        : null,
      give: giveRes.data
        ? {
            id: giveRes.data.id,
            description: giveRes.data.description,
            category: giveRes.data.category,
          }
        : null,
    },
    success: true,
  });
}
