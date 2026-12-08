import { type NextRequest, NextResponse } from "next/server";

import { requireCronSecret } from "@/lib/auth";
import { sendWeeklySummary } from "@/lib/email/organizer-notifications";

/**
 * Weekly: one email per organizer who turned it on, summarising the events
 * something happened in during the last seven days. Not tied to any event
 * date. Skips anyone who already got one in the last six days.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  const cron = requireCronSecret(request);
  if (!cron.ok) return cron.response;
  const summary = await sendWeeklySummary();
  return NextResponse.json({ success: true, summary });
}

export const GET = handler;
export const POST = handler;
