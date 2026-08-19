import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { matchingRunsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { MatchingRun } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchingRun>>> {
  const supabase = createClient(cookies());
  const { id: eventId, runId } = await params;
  const auth = await authorizeMatchingManager(supabase, eventId);
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.message },
      { status: auth.status },
    );
  }
  const result = await matchingRunsService.getRun(supabase, eventId, runId);
  if (result.error || !result.data) {
    return NextResponse.json(
      { data: null, success: false, message: "Matching run not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ data: result.data, success: true });
}
