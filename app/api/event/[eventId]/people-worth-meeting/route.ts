import { type NextRequest, NextResponse } from "next/server";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

interface PersonCard {
  matchId: string;
  name: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  occupation: string | null;
  whySentence: string | null;
  matchCount: number;
}

interface PeopleWorthMeetingResponse {
  matchingMode: string;
  people: PersonCard[];
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<PeopleWorthMeetingResponse>>> {
  const { eventId } = await params;
  const token = getAttendeeToken(request, eventId);

  if (!token) {
    return NextResponse.json(
      { data: null, success: false, message: "Token required." },
      { status: 401 },
    );
  }

  const admin = createAdminClient();

  // Validate attendee token
  const { data: viewer } = await findAttendeeRow(eventId, token);

  if (!viewer) {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid token." },
      { status: 401 },
    );
  }

  // Fetch event matching mode
  const { data: event } = await admin
    .from("events")
    .select("matching_mode")
    .eq("id", eventId)
    .single<{ matching_mode: string }>();

  const matchingMode = event?.matching_mode ?? "pre_event";

  // Fetch a wider recent window, then group by counterpart attendee. Manual
  // batches can create multiple Dream/Give rows with the same person, but this
  // preview should show each person once.
  const { data: matches } = await admin
    .from("matches")
    .select(
      "id, attendee_a_id, attendee_b_id, direction, why_sentence, created_at, status",
    )
    .eq("event_id", eventId)
    .neq("status", "deleted")
    .neq("status", "declined")
    .or(`attendee_a_id.eq.${viewer.id},attendee_b_id.eq.${viewer.id}`)
    .order("created_at", { ascending: false })
    .limit(20)
    .returns<
      {
        id: string;
        attendee_a_id: string;
        attendee_b_id: string;
        direction: string;
        status: string;
        why_sentence: string | null;
        created_at: string;
      }[]
    >();

  if (!matches || matches.length === 0) {
    return NextResponse.json({
      data: { matchingMode, people: [] },
      success: true,
    });
  }

  // Collect other attendee IDs
  const otherIds = matches.map((m) =>
    m.attendee_a_id === viewer.id ? m.attendee_b_id : m.attendee_a_id,
  );

  // Fetch attendee names and emails
  const { data: attendees } = await admin
    .from("event_attendees")
    .select("id, name, email")
    .in("id", otherIds)
    .returns<{ id: string; name: string; email: string }[]>();

  // Fetch attendee profiles (photo, phone, occupation)
  const { data: profiles } = await admin
    .from("attendee_profiles")
    .select("attendee_id, full_name, photo_url, phone, occupation")
    .in("attendee_id", otherIds)
    .returns<
      {
        attendee_id: string;
        full_name: string | null;
        photo_url: string | null;
        phone: string | null;
        occupation: string | null;
      }[]
    >();

  const attendeeMap = new Map((attendees ?? []).map((a) => [a.id, a]));
  const profileMap = new Map((profiles ?? []).map((p) => [p.attendee_id, p]));

  const peopleByAttendee = new Map<string, PersonCard>();
  for (const m of matches) {
    const otherId =
      m.attendee_a_id === viewer.id ? m.attendee_b_id : m.attendee_a_id;
    const existing = peopleByAttendee.get(otherId);
    if (existing) {
      existing.matchCount += 1;
      continue;
    }

    const att = attendeeMap.get(otherId);
    const prof = profileMap.get(otherId);

    // Contact details only once both people have accepted.
    const unlocked = m.status === "unlocked";
    peopleByAttendee.set(otherId, {
      matchId: m.id,
      name: prof?.full_name ?? att?.name ?? "Unknown",
      email: unlocked ? (att?.email ?? "") : "",
      phone: unlocked ? (prof?.phone ?? null) : null,
      photoUrl: prof?.photo_url ?? null,
      occupation: prof?.occupation ?? null,
      whySentence: m.why_sentence ?? null,
      matchCount: 1,
    });
  }

  const people = Array.from(peopleByAttendee.values()).slice(0, 5);

  return NextResponse.json({
    data: { matchingMode, people },
    success: true,
  });
}
