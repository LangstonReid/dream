import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { matchSuggestionsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { TriggeringLens } from "@/types/database";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export interface AISuggestion {
  id: string;
  dreamId: string;
  giveId: string;
  helpfulnessScore: number;
  triggeringLens: TriggeringLens;
  oneLineExplanation: string;
  attendeeAId: string;
  attendeeAName: string;
  attendeeBId: string;
  attendeeBName: string;
  attendeeAGive: string;
  attendeeBDream: string;
  attendeeAOccupation: string;
  attendeeBOccupation: string;
  confidence: number;
  reasoning: string;
  /** Pulled in from the next band down so a person reaches 3 (FR-MAT-7). */
  addedToReachMinimum: boolean;
  isMutual: boolean;
  band: string | null;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AISuggestion[]>>> {
  const supabase = createClient(cookies());
  const { id: eventId } = await params;
  const auth = await authorizeMatchingManager(supabase, eventId);
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.message },
      { status: auth.status },
    );
  }

  const result = await matchSuggestionsService.listSurfacedByEvent(
    supabase,
    eventId,
    auth.event.aiMatchSurfacingThreshold,
  );
  if (result.error || !result.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: result.error ?? "Failed to load suggestions.",
      },
      { status: 500 },
    );
  }
  if (result.data.length === 0) {
    return NextResponse.json({ data: [], success: true });
  }

  const attendeeIds = [
    ...new Set(
      result.data.flatMap((suggestion) =>
        [suggestion.attendeeAId, suggestion.attendeeBId].filter(
          (id): id is string => Boolean(id),
        ),
      ),
    ),
  ];
  const [attendeesResult, profilesResult] = await Promise.all([
    supabase
      .from("event_attendees")
      .select("id, name")
      .in("id", attendeeIds)
      .returns<Array<{ id: string; name: string }>>(),
    supabase
      .from("attendee_profiles")
      .select("attendee_id, full_name, occupation")
      .eq("event_id", eventId)
      .in("attendee_id", attendeeIds)
      .returns<
        Array<{ attendee_id: string; full_name: string; occupation: string }>
      >(),
  ]);
  const attendeeMap = new Map(
    (attendeesResult.data ?? []).map((attendee) => [
      attendee.id,
      attendee.name,
    ]),
  );
  const profileMap = new Map(
    (profilesResult.data ?? []).map((profile) => [
      profile.attendee_id,
      profile,
    ]),
  );

  const suggestions = result.data.flatMap((suggestion): AISuggestion[] => {
    if (
      !suggestion.dreamId ||
      !suggestion.giveId ||
      !suggestion.attendeeAId ||
      !suggestion.attendeeBId ||
      suggestion.helpfulnessScore === null ||
      !suggestion.triggeringLens
    )
      return [];
    const giverProfile = profileMap.get(suggestion.attendeeAId);
    const receiverProfile = profileMap.get(suggestion.attendeeBId);
    const explanation = suggestion.oneLineExplanation ?? "";
    return [
      {
        id: suggestion.id,
        dreamId: suggestion.dreamId,
        giveId: suggestion.giveId,
        helpfulnessScore: suggestion.helpfulnessScore,
        triggeringLens: suggestion.triggeringLens,
        oneLineExplanation: explanation,
        attendeeAId: suggestion.attendeeAId,
        attendeeAName:
          giverProfile?.full_name ??
          attendeeMap.get(suggestion.attendeeAId) ??
          "Attendee",
        attendeeBId: suggestion.attendeeBId,
        attendeeBName:
          receiverProfile?.full_name ??
          attendeeMap.get(suggestion.attendeeBId) ??
          "Attendee",
        attendeeAGive: suggestion.giveDescription ?? "",
        attendeeBDream: suggestion.dreamDescription ?? "",
        attendeeAOccupation: giverProfile?.occupation ?? "",
        attendeeBOccupation: receiverProfile?.occupation ?? "",
        confidence: suggestion.helpfulnessScore,
        reasoning: explanation,
        addedToReachMinimum: suggestion.addedToReachMinimum,
        isMutual: suggestion.isMutual,
        band: suggestion.band,
      },
    ];
  });
  return NextResponse.json({ data: suggestions, success: true });
}
