import { type NextRequest, NextResponse } from "next/server";

import { MATCHING_SERVER_MODE } from "@/lib/ai-matching/core";
import {
  advanceMatchingRun,
  cleanupMatchingRuns,
} from "@/lib/ai-matching/worker";
import { requireCronSecret } from "@/lib/auth";
import { advanceActiveBulkAcceptJobs } from "@/lib/services/bulk-accept.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatchingRun } from "@/types/database";

export const maxDuration = 60;

/**
 * Matching sweeper. Runs every minute (vercel.json). It also carries on any
 * "accept many suggestions" job (lib/services/bulk-accept.service.ts), so the
 * one schedule covers both.
 *
 * The organizer's "start matching" request already does up to 45 seconds of
 * work inline. This cron picks up whatever is left: it recovers runs that
 * stopped moving, then spends its time budget advancing the oldest active
 * runs. With a 50 second budget and four scoring batches in flight, one tick
 * clears roughly 150 to 200 candidate pairs, so a 1,000 attendee event
 * (about 10,000 pairs, most of them served from the score cache on later
 * runs) finishes in well under an hour of ticks.
 */
const TICK_BUDGET_MS = 50_000;
const STALE_RUN_MINUTES = 30;
const BULK_ACCEPT_SLICE_MS = 15_000;
/**
 * In server mode the cron only takes a run that has not moved for this long.
 * Retrieval and explanations write nothing to the run while they work, and
 * retrieval alone may take two minutes, so a short window would take a run
 * that is healthy.
 */
const SERVER_MODE_STALLED_MS = 10 * 60_000;

async function handler(request: NextRequest): Promise<NextResponse> {
  const cron = requireCronSecret(request);
  if (!cron.ok) return cron.response;

  const started = Date.now();
  const admin = createAdminClient();

  const recovered = await admin.rpc("recover_stuck_matching_runs", {
    p_stale_minutes: STALE_RUN_MINUTES,
  });

  let activeRuns = admin
    .from("matching_runs")
    .select("*")
    .in("status", [
      "queued",
      "embedding",
      "retrieving",
      "scoring",
      "explaining",
    ]);
  // A server that carries its own runs leaves them alone and only recovers one
  // that stopped moving, for instance after a restart.
  if (MATCHING_SERVER_MODE) {
    activeRuns = activeRuns.lt(
      "updated_at",
      new Date(Date.now() - SERVER_MODE_STALLED_MS).toISOString(),
    );
  }
  const { data, error } = await activeRuns
    .order("updated_at", { ascending: true })
    .limit(5)
    .returns<DbMatchingRun[]>();
  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }

  // "Accept many suggestions" jobs get their own slice first, so a long
  // matching run cannot starve them.
  const bulkJobs = await advanceActiveBulkAcceptJobs(
    admin,
    BULK_ACCEPT_SLICE_MS,
  );

  let advanced = 0;
  let failed = 0;
  const runs = data ?? [];
  for (const [index, run] of runs.entries()) {
    const remaining = TICK_BUDGET_MS - (Date.now() - started);
    if (remaining <= 2_000) break;
    // Share the remaining budget across the runs still waiting.
    const share = Math.floor(remaining / (runs.length - index));
    try {
      await advanceMatchingRun(admin, run.id, undefined, {
        timeBudgetMs: share,
      });
      advanced++;
    } catch {
      failed++;
    }
  }

  const retentionCutoff = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();
  await cleanupMatchingRuns(admin, retentionCutoff);
  return NextResponse.json({
    success: true,
    summary: {
      recovered: recovered.data ?? 0,
      advanced,
      failed,
      bulkAcceptJobs: bulkJobs,
      elapsedMs: Date.now() - started,
    },
  });
}

export const GET = handler;
export const POST = handler;
