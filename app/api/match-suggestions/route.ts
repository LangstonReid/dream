import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { matchSuggestionsService } from "@/lib/services/supabase";
import type { ApiResponse } from "@/types";
import type {
  MatchSuggestion,
  CreateMatchSuggestionInput,
  SuggestionStatus,
} from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<MatchSuggestion[]>>> {
  const supabase = createClient(cookies());
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("eventId");
  const status = searchParams.get("status") as SuggestionStatus | null;

  if (!eventId) {
    return NextResponse.json(
      { data: [], success: false, message: "eventId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await matchSuggestionsService.getSuggestionsByEvent(
    supabase,
    eventId,
    status ?? undefined,
  );

  if (error || !data)
    return NextResponse.json(
      { data: [], success: false, message: error ?? "Error" },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true });
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<MatchSuggestion>>> {
  const supabase = createClient(cookies());
  const body = (await request.json()) as CreateMatchSuggestionInput;

  if (!body.eventId || !body.userAId || !body.userBId) {
    return NextResponse.json(
      {
        data: null as unknown as MatchSuggestion,
        success: false,
        message: "eventId, userAId and userBId are required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await matchSuggestionsService.createSuggestion(
    supabase,
    body,
  );
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as MatchSuggestion,
        success: false,
        message: error ?? "Error",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true }, { status: 201 });
}
