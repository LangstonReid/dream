import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  activityLogService,
  eventsService,
  matchesService,
} from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Match } from "@/types/entities";
import type { DbMatch } from "@/types/database";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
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
  if (event.organizerId !== user.id) {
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
  }

  if (event.status === "archived") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.archiveBlocked,
      },
      { status: 422 },
    );
  }

  const body = (await request.json()) as { giveId: string; dreamId: string };

  if (!body.giveId || !body.dreamId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "giveId and dreamId are required",
      },
      { status: 400 },
    );
  }

  // Fetch the give to get the giver attendee
  const { data: giveRow, error: giveError } = await supabase
    .from("gives")
    .select("id, attendee_id, event_id")
    .eq("id", body.giveId)
    .eq("event_id", eventId)
    .single();

  if (giveError || !giveRow) {
    return NextResponse.json(
      { data: null, success: false, message: "Give not found in this event." },
      { status: 400 },
    );
  }

  // Fetch the dream to get the receiver attendee
  const { data: dreamRow, error: dreamError } = await supabase
    .from("dreams")
    .select("id, attendee_id, event_id")
    .eq("id", body.dreamId)
    .eq("event_id", eventId)
    .single();

  if (dreamError || !dreamRow) {
    return NextResponse.json(
      { data: null, success: false, message: "Dream not found in this event." },
      { status: 400 },
    );
  }

  const attendeeAId = giveRow.attendee_id as string;
  const attendeeBId = dreamRow.attendee_id as string;

  if (!attendeeAId || !attendeeBId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Give and Dream must belong to attendees.",
      },
      { status: 400 },
    );
  }

  if (attendeeAId === attendeeBId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Giver and Receiver must be different attendees.",
      },
      { status: 400 },
    );
  }

  // Duplicate check: same give+dream pair already matched (non-deleted)
  const { data: existingMatches } = await supabase
    .from("matches")
    .select("id")
    .eq("event_id", eventId)
    .eq("give_id", body.giveId)
    .eq("dream_id", body.dreamId)
    .neq("status", "deleted")
    .returns<Pick<DbMatch, "id">[]>();

  if (existingMatches && existingMatches.length > 0) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "A match for this Give and Dream already exists.",
      },
      { status: 409 },
    );
  }

  const { data, error } = await matchesService.createAttendeeMatch(supabase, {
    eventId,
    tenantId: event.tenantId,
    attendeeAId,
    attendeeBId,
    direction: "a_gives_b",
    giveId: body.giveId,
    dreamId: body.dreamId,
  });

  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Failed to create match.",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.MATCH_CREATED,
    metadata: {
      matchId: data.id,
      attendeeAId,
      attendeeBId,
      giveId: body.giveId,
      dreamId: body.dreamId,
    },
  });

  return NextResponse.json({ data, success: true }, { status: 201 });
}
