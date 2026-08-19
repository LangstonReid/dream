import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { matchingRunsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { MatchingRun } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchingRun>>> {
  const supabase = createClient(cookies());
  const { id: eventId } = await params;
  const auth = await authorizeMatchingManager(supabase, eventId);
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.message },
      { status: auth.status },
    );
  }
  if (auth.event.status === "archived") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Archived events cannot start matching runs.",
      },
      { status: 422 },
    );
  }

  const result = await matchingRunsService.createOrGetActiveRun(
    supabase,
    eventId,
    auth.user.id,
  );
  if (result.error || !result.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: result.error ?? "Failed to start matching.",
      },
      { status: 500 },
    );
  }
  return NextResponse.json(
    { data: result.data, success: true },
    { status: 202 },
  );
}
