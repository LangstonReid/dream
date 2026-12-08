import { after, type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizer } from "@/lib/auth";
import { bulkAccept } from "@/lib/copy/matches";
import {
  type BulkAcceptJob,
  bulkAcceptBodySchema,
} from "@/lib/organizer/bulk-accept";
import {
  advanceBulkAcceptJob,
  createBulkAcceptJob,
} from "@/lib/services/bulk-accept.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const maxDuration = 60;

/** Seconds of work done right after the click; the cron carries on from there. */
const KICKOFF_BUDGET_MS = 45_000;

/**
 * Accept many suggestions as a background job. Replies at once with the job,
 * then keeps working after the response. Closing the page changes nothing.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<BulkAcceptJob>>> {
  const eventId = z
    .string()
    .uuid()
    .safeParse((await params).id);
  if (!eventId.success) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  const auth = await requireOrganizer(eventId.data);
  if (!auth.ok)
    return auth.response as NextResponse<ApiResponse<BulkAcceptJob>>;

  if (auth.event.status === "archived") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.closedBlocked,
      },
      { status: 422 },
    );
  }

  const body = bulkAcceptBodySchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!body.success) {
    return NextResponse.json(
      { data: null, success: false, message: "Choose suggestions to accept." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const created = await createBulkAcceptJob(admin, {
    eventId: eventId.data,
    userId: auth.userId,
    suggestionIds: body.data.suggestionIds,
  });
  if ("error" in created) {
    return NextResponse.json(
      { data: null, success: false, message: created.error },
      { status: 500 },
    );
  }

  // One job per event. A second request is refused, not folded into the first:
  // its suggestions would otherwise be dropped without the organizer knowing.
  if (!created.created) {
    return NextResponse.json(
      {
        data: created.job,
        success: false,
        message: bulkAccept.alreadyRunning,
      },
      { status: 409 },
    );
  }

  after(() =>
    advanceBulkAcceptJob(admin, created.job.id, {
      timeBudgetMs: KICKOFF_BUDGET_MS,
    }),
  );
  return NextResponse.json(
    { data: created.job, success: true },
    { status: 202 },
  );
}
