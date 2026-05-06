import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { matchesService } from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import type { ApiResponse } from "@/types";
import type { Match, MatchStatus } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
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

  const { id } = await params;
  const { data, error } = await matchesService.getMatch(supabase, id);

  if (error || !data)
    return NextResponse.json(
      {
        data: null,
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

  const { id } = await params;

  const { data: existing, error: fetchError } = await matchesService.getMatch(
    supabase,
    id,
  );
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (existing.userAId !== user.id && existing.userBId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const { status } = (await request.json()) as { status: MatchStatus };

  if (!status) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "status is required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await matchesService.transitionStatus(
    supabase,
    id,
    status,
  );
  if (error || !data) {
    const httpStatus =
      error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Update failed",
      },
      { status: httpStatus },
    );
  }
  return NextResponse.json({ data, success: true });
}

export async function DELETE(
  _request: NextRequest,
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

  const { id } = await params;

  const { data: existing, error: fetchError } = await matchesService.getMatch(
    supabase,
    id,
  );
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (existing.userAId !== user.id && existing.userBId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  // Soft delete — sets status to 'deleted' via the state machine
  const { data, error } = await matchesService.deleteMatch(supabase, id);

  if (error || !data) {
    const httpStatus =
      error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Delete failed",
      },
      { status: httpStatus },
    );
  }
  return NextResponse.json({ data, success: true });
}
