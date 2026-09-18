import { cookies } from "next/headers";
import { after, type NextRequest, NextResponse } from "next/server";

import { authorizeMatchingManager } from "@/lib/ai-matching/auth";
import { advanceMatchingRun } from "@/lib/ai-matching/worker";
import { matchingRunsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { MatchingRun } from "@/types/entities";

/** Seconds of work done inline when an organizer presses "start". */
const MATCHING_KICKOFF_BUDGET_MS = 45_000;

export const maxDuration = 60;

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
  // Start working right away instead of waiting for the next cron tick. The
  // cron remains the safety net for anything this invocation does not finish.
  const runId = result.data.id;
  after(async () => {
    try {
      await advanceMatchingRun(createAdminClient(), runId, undefined, {
        timeBudgetMs: MATCHING_KICKOFF_BUDGET_MS,
      });
    } catch (error) {
      console.error(`Matching kick-off failed for run ${runId}:`, error);
    }
  });

  return NextResponse.json(
    { data: result.data, success: true },
    { status: 202 },
  );
}
