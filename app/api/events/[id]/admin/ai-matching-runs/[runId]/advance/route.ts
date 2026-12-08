import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { MATCHING_REQUEST_BUDGET_MS } from "@/lib/ai-matching/core";
import { advanceMatchingRun } from "@/lib/ai-matching/worker";
import { matchingRunsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { MatchingRun } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string; runId: string }>;
}

// One step with many workers can take longer than a minute while the database
// is busy. A function killed at 60 seconds leaves the pairs it claimed locked
// until the claim expires, so this matches the start route and the cron.
export const maxDuration = 300;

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
    // With a budget the workers keep taking batches, as they do in the start
    // request. Without one a call is a single round of batches, and a run that
    // outlasted the start request would move one round per call.
    const run = await advanceMatchingRun(
      createAdminClient(),
      runId,
      undefined,
      { timeBudgetMs: MATCHING_REQUEST_BUDGET_MS },
    );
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
