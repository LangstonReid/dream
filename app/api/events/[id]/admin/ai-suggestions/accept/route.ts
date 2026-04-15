import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  activityLogService,
  eventsService,
  matchesService,
  matchSuggestionsService,
} from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Match } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface AcceptBody {
  suggestionId: string;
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

  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (event.organizerId !== user.id && !isSuperAdmin) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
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

  const body = (await request.json()) as Partial<AcceptBody>;

  if (!body.suggestionId) {
    return NextResponse.json(
      { data: null, success: false, message: "suggestionId is required" },
      { status: 400 },
    );
  }

  const suggestionRes = await matchSuggestionsService.getSuggestion(
    supabase,
    body.suggestionId,
  );
  const suggestion = suggestionRes.data;

  if (!suggestion || suggestion.eventId !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: "Suggestion not found." },
      { status: 404 },
    );
  }
  if (!suggestion.attendeeAId || !suggestion.attendeeBId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Suggestion is missing attendee references.",
      },
      { status: 422 },
    );
  }
  if (suggestion.status !== "pending_review") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Suggestion has already been reviewed.",
      },
      { status: 409 },
    );
  }

  const { data: match, error: matchError } =
    await matchesService.createAttendeeMatch(supabase, {
      eventId,
      tenantId: event.tenantId,
      attendeeAId: suggestion.attendeeAId,
      attendeeBId: suggestion.attendeeBId,
      direction: "a_gives_b",
    });

  if (matchError || !match) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: matchError ?? "Match could not be created. Please try again.",
      },
      { status: 500 },
    );
  }

  await matchSuggestionsService.updateSuggestionStatus(
    supabase,
    suggestion.id,
    "approved",
  );

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.MATCH_AI_ACCEPTED,
    metadata: {
      matchId: match.id,
      suggestionId: suggestion.id,
      attendeeAId: suggestion.attendeeAId,
      attendeeBId: suggestion.attendeeBId,
    },
  });

  return NextResponse.json({ data: match, success: true }, { status: 201 });
}
