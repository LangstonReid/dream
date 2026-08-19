import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { advanceMatchingRun } from "@/lib/ai-matching/worker";
import { matchingRunsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { MatchingRun } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
}

export const maxDuration = 60;

export async function POST(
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
  const existing = await matchingRunsService.getRun(supabase, eventId, runId);
  if (!existing.data) {
    return NextResponse.json(
      { data: null, success: false, message: "Matching run not found." },
      { status: 404 },
    );
  }
  try {
    const run = await advanceMatchingRun(createAdminClient(), runId);
    return NextResponse.json({ data: run, success: true });
  } catch (error) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to advance matching run.",
      },
      { status: 500 },
    );
  }
}
