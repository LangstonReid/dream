import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizer } from "@/lib/auth";
import { matchingRunsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const paramsSchema = z.object({ id: z.string().uuid() });

/**
 * Whether this event may start matching right now: how many people are ready
 * out of the 20 needed, and how many of the 2 runs in the rolling 7 days are
 * left (FR-MAT-1, FR-MAT-2). The start route enforces the same rules; this
 * only reports them so the screen can show progress.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid event id." },
      { status: 400 },
    );
  }
  const eventId = parsed.data.id;

  const auth = await requireOrganizer(eventId);
  if (!auth.ok) return auth.response;

  const result = await matchingRunsService.getRunAllowance(
    createAdminClient(),
    eventId,
  );
  if (result.error || !result.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: result.error ?? "Readiness could not be loaded.",
      },
      { status: 500 },
    );
  }
  return NextResponse.json({ data: result.data, success: true });
}
