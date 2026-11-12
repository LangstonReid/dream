import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizer } from "@/lib/auth";
import type { BulkAcceptJob } from "@/lib/organizer/bulk-accept";
import { getLatestBulkAcceptJob } from "@/lib/services/bulk-accept.service";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";

/**
 * The event's newest "accept many" job, for the progress panel. The organizer
 * is checked first, and the read still goes through their own session, so row
 * security is a second lock.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<BulkAcceptJob | null>>> {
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
  if (!auth.ok) {
    return auth.response as NextResponse<ApiResponse<BulkAcceptJob | null>>;
  }

  const job = await getLatestBulkAcceptJob(
    createClient(cookies()),
    eventId.data,
  );
  return NextResponse.json(
    { data: job, success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
