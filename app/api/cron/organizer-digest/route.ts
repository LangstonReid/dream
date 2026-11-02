import { type NextRequest, NextResponse } from "next/server";

import { requireCronSecret } from "@/lib/auth";
import { sendDailyDigest } from "@/lib/email/organizer-notifications";

/**
 * Daily: one email per organizer listing the events that got new suggested
 * matches in the last day. Skips anyone who has it off, and anyone who already
 * got one in the last 20 hours, so calling it twice sends once.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  const cron = requireCronSecret(request);
  if (!cron.ok) return cron.response;
  const summary = await sendDailyDigest();
  return NextResponse.json({ success: true, summary });
}

export const GET = handler;
export const POST = handler;
