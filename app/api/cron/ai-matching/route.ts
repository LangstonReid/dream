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

export const maxDuration = 300;

/**
 * Matching sweeper. Runs every minute (vercel.json). It also carries on any
 * "accept many suggestions" job (lib/services/bulk-accept.service.ts), so the
 * one schedule covers both.
 *
 * The organizer's "start matching" request already carries up to four minutes
 * of work. This cron picks up whatever is left: it recovers runs that stopped
 * moving, then spends its time budget advancing the oldest active runs. It
 * leaves a run alone while another invocation is still writing to it, so two
 * ticks do not pile their workers onto the same run. The 300 second limit is
 * set here, not left to the project default, and the four minute budget below
 * leaves room for the batches still under way when it ends.
 */
const TICK_BUDGET_MS = 240_000;
const STALE_RUN_MINUTES = 30;
const BULK_ACCEPT_SLICE_MS = 15_000;
/**
 * In server mode the cron only takes a run that has not moved for this long.
 * Retrieval and explanations write nothing to the run while they work, and
 * retrieval alone may take two minutes, so a short window would take a run
 * that is healthy.
 */
const SERVER_MODE_STALLED_MS = 10 * 60_000;
/**
 * Otherwise a run is left alone while it was written to this recently. Scoring
 * writes its progress every few seconds, so a run another invocation is working
 * on is skipped, and one whose invocation ended is picked up on the next tick.
 */
const ACTIVE_RUN_IDLE_MS = 30_000;

async function handler(request: NextRequest): Promise<NextResponse> {
  const cron = requireCronSecret(request);
  if (!cron.ok) return cron.response;

  const started = Date.now();
  const admin = createAdminClient();

  const recovered = await admin.rpc("recover_stuck_matching_runs", {
    p_stale_minutes: STALE_RUN_MINUTES,
  });

  const activeRuns = admin
    .from("matching_runs")
    .select("*")
    .in("status", [
      "queued",
      "embedding",
      "retrieving",
      "scoring",
      "explaining",
    ])
    // A server that carries its own runs only recovers one that stopped moving,
    // for instance after a restart. Elsewhere a run is taken once its last
    // invocation has been quiet for a short while.
    .lt(
      "updated_at",
      new Date(
        Date.now() -
          (MATCHING_SERVER_MODE ? SERVER_MODE_STALLED_MS : ACTIVE_RUN_IDLE_MS),
      ).toISOString(),
    );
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
