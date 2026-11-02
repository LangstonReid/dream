import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { sendMatchNotificationPair } from "@/lib/email/match-notification-orchestrator";
import {
  activityLogService,
  eventsService,
  matchesService,
  matchSuggestionsService,
} from "@/lib/services";
import { orchestrateMatchEmail } from "@/lib/services/match-emails.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { getReceiverAttendeeId } from "@/lib/services/matches.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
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
      .select("user_role, name, email")
      .eq("id", user.id)
      .single<{ user_role: string; name: string | null; email: string }>(),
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
  if (
    !suggestion.attendeeAId ||
    !suggestion.attendeeBId ||
    !suggestion.giveId ||
    !suggestion.dreamId
  ) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Suggestion is missing exact Dream or Give references.",
      },
      { status: 422 },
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

  const { data: matchId, error: transactionError } = await supabase.rpc(
    "accept_ai_match_suggestion",
    {
      p_event_id: eventId,
      p_suggestion_id: suggestion.id,
    },
  );

  if (transactionError || !matchId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          transactionError?.message ??
          "Match could not be created. Please try again.",
      },
      { status: transactionError?.code === "23505" ? 409 : 500 },
    );
  }
  const matchResult = await matchesService.getMatch(
    supabase,
    matchId as string,
  );
  const match = matchResult.data;
  if (!match) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Accepted match could not be loaded.",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.MATCH_AI_ACCEPTED,
    metadata: {
      matchId: match.id,
      suggestionId: suggestion.id,
      attendeeAId: suggestion.attendeeAId,
      attendeeBId: suggestion.attendeeBId,
      giveId: suggestion.giveId,
      dreamId: suggestion.dreamId,
    },
  });

  // Auto-notify: per redesign spec A3, accepting an AI-suggested match must
  // immediately send the match notification email and transition the match
  // to "notified", but only when the event's match_delivery_timing is
  // 'before_during'. When it's 'after', the match stays pending; the
  // post-event cron flushes notifications once event_date has passed (spec F2).
  const admin = createAdminClient();
  const receiverAttendeeId = getReceiverAttendeeId(match);
  let finalMatch: Match = match;
  const shouldSendNow = event.matchDeliveryTiming !== "after";

  if (shouldSendNow && receiverAttendeeId) {
    const organizerName =
      profileResult.data?.name ?? profileResult.data?.email ?? "The Organizer";

    const orchestrated = await orchestrateMatchEmail(admin, {
      userId: user.id,
      matchId: match.id,
      emailType: "match_notification",
      send: () => sendMatchNotificationPair(admin, match, event, organizerName),
    });

    if (orchestrated.success) {
      const { data: notified } = await matchesService.transitionStatus(
        admin,
        match.id,
        "notified",
      );
      if (notified) finalMatch = notified;

      await activityLogService.logActivity(admin, {
        eventId,
        userId: user.id,
        action: ACTIVITY_ACTIONS.MATCH_NOTIFIED,
        metadata: {
          matchId: match.id,
          receiverAttendeeId,
          autoTriggeredByAccept: true,
        },
      });
    }
  }

  return NextResponse.json(
    { data: finalMatch, success: true },
    { status: 201 },
  );
}
