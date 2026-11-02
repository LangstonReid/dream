import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import {
  activityLogService,
  eventsService,
  matchesService,
} from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Match } from "@/types/entities";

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
  if (!(await isEventOrganizer(user.id, event))) {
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

  const { data: matchId, error } = await supabase.rpc(
    "create_manual_match_with_feedback",
    {
      p_event_id: eventId,
      p_give_id: body.giveId,
      p_dream_id: body.dreamId,
    },
  );

  if (error || !matchId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error?.message ?? "Failed to create match.",
      },
      { status: error?.code === "23505" ? 409 : 500 },
    );
  }
  const matchResult = await matchesService.getMatch(
    supabase,
    matchId as string,
  );
  const data = matchResult.data;
  if (!data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Created match could not be loaded.",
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
      giveId: body.giveId,
      dreamId: body.dreamId,
    },
  });

  return NextResponse.json({ data, success: true }, { status: 201 });
}
