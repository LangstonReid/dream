import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { matchesService } from "@/lib/services";

import type { ApiResponse } from "@/types";
import type { Match, CreateMatchInput } from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<Match[]>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: [], success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("eventId");
  const userId = searchParams.get("userId");

  if (userId) {
    const { data, error } = await matchesService.getMatchesByUser(
      supabase,
      userId,
    );
    if (error || !data)
      return NextResponse.json(
        { data: [], success: false, message: error ?? "Error" },
        { status: 500 },
      );
    return NextResponse.json({ data, success: true });
  }

  if (!eventId) {
    return NextResponse.json(
      { data: [], success: false, message: "eventId or userId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await matchesService.getMatchesByEvent(
    supabase,
    eventId,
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
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as Match, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const body = (await request.json()) as CreateMatchInput;

  if (
    !body.eventId ||
    !body.tenantId ||
    !body.userAId ||
    !body.userBId ||
    !body.direction
  ) {
    return NextResponse.json(
      {
        data: null as unknown as Match,
        success: false,
        message:
          "eventId, tenantId, userAId, userBId and direction are required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await matchesService.createMatch(supabase, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as Match,
        success: false,
        message: error ?? "Error",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true }, { status: 201 });
}
