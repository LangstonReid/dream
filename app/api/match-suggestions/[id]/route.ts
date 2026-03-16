import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { matchSuggestionsService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import type { MatchSuggestion, SuggestionStatus } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchSuggestion>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as MatchSuggestion, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;
  const { data, error } = await matchSuggestionsService.getSuggestion(
    supabase,
    id,
  );

  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as MatchSuggestion,
        success: false,
        message: error ?? "Not found",
      },
      { status: 404 },
    );
  return NextResponse.json({ data, success: true });
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchSuggestion>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as MatchSuggestion, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;
  const { status } = (await request.json()) as { status: SuggestionStatus };

  if (!status) {
    return NextResponse.json(
      {
        data: null as unknown as MatchSuggestion,
        success: false,
        message: "status is required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await matchSuggestionsService.updateSuggestionStatus(
    supabase,
    id,
    status,
  );
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as MatchSuggestion,
        success: false,
        message: error ?? "Update failed",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true });
}
