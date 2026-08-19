import { type NextRequest, NextResponse } from "next/server";

import {
  advanceMatchingRun,
  cleanupMatchingRuns,
} from "@/lib/ai-matching/worker";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatchingRun } from "@/types/database";

export const maxDuration = 60;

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

  const admin = createAdminClient();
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
  for (const run of data ?? []) {
    try {
      await advanceMatchingRun(admin, run.id);
      advanced++;
    } catch {
      failed++;
    }
  }
  const retentionCutoff = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();
  await cleanupMatchingRuns(admin, retentionCutoff);
  return NextResponse.json({ success: true, summary: { advanced, failed } });
}

export const GET = handler;
export const POST = handler;
