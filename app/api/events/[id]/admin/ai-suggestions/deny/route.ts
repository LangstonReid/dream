import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import {
  activityLogService,
  eventsService,
  matchSuggestionsService,
} from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type MatchSuggestion } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface DenyBody {
  suggestionId: string;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchSuggestion>>> {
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
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const body = (await request.json()) as Partial<DenyBody>;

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
  if (suggestion.pairState !== "pending") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Suggestion has already been reviewed.",
      },
      { status: 409 },
    );
  }

  const { error: updateError } = await supabase.rpc(
    "deny_ai_match_suggestion",
    {
      p_event_id: eventId,
      p_suggestion_id: suggestion.id,
    },
  );

  if (updateError) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: updateError.message ?? "Failed to update suggestion status.",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.SUGGESTION_REJECTED,
    metadata: {
      suggestionId: suggestion.id,
      attendeeAId: suggestion.attendeeAId,
      attendeeBId: suggestion.attendeeBId,
    },
  });

  const refreshed = await matchSuggestionsService.getSuggestion(
    supabase,
    suggestion.id,
  );
  return NextResponse.json({ data: refreshed.data, success: true });
}
