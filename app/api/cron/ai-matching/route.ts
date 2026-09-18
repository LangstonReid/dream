import { type NextRequest, NextResponse } from "next/server";

import {
  advanceMatchingRun,
  cleanupMatchingRuns,
} from "@/lib/ai-matching/worker";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatchingRun } from "@/types/database";

export const maxDuration = 60;

/**
 * Matching sweeper. Runs every minute (vercel.json).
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

async function handler(request: NextRequest): Promise<NextResponse> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "CRON_SECRET is not configured." },
      { status: 500 },
    );
  }

  const started = Date.now();
  const admin = createAdminClient();

  const recovered = await admin.rpc("recover_stuck_matching_runs", {
    p_stale_minutes: STALE_RUN_MINUTES,
  });

  const { data, error } = await admin
    .from("matching_runs")
    .select("*")
    .in("status", ["queued", "embedding", "retrieving", "scoring"])
    .order("updated_at", { ascending: true })
    .limit(5)
    .returns<DbMatchingRun[]>();
  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }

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
      elapsedMs: Date.now() - started,
    },
  });
}

export const GET = handler;
export const POST = handler;
