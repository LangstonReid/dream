import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

import { sendAttendeeMagicLinkEmail } from "@/lib/email/send-attendee-magic-link";
import { activityLogService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const MAGIC_LINK_TTL_MINUTES = 15;

export async function POST(
  req: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { eventId } = await params;

  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request body." },
      { status: 400 },
    );
  }

  const email = body.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json(
      { success: false, message: "Email is required." },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();

  // Verify event exists and is active
  const { data: event } = await supabase
    .from("events")
    .select("name, status")
    .eq("id", eventId)
    .single<{ name: string; status: string }>();

  if (!event || event.status !== "active") {
    // Return success to avoid event enumeration
    return NextResponse.json({ success: true });
  }

  // Look up completed attendee by email + event
  const { data: attendee } = await supabase
    .from("event_attendees")
    .select("id, name, email, onboarding_completed")
    .eq("event_id", eventId)
    .eq("email", email)
    .eq("onboarding_completed", true)
    .single<{
      id: string;
      name: string;
      email: string;
      onboarding_completed: boolean;
    }>();

  if (!attendee) {
    // Silent — caller will show "join event" suggestion based on empty response
    return NextResponse.json({ success: true, data: { found: false } });
  }

  // Issue a fresh token valid for MAGIC_LINK_TTL_MINUTES
  const newToken = randomUUID();
  const expiresAt = new Date(
    Date.now() + MAGIC_LINK_TTL_MINUTES * 60 * 1000,
  ).toISOString();

  await supabase
    .from("event_attendees")
    .update({ token: newToken, token_expires_at: expiresAt })
    .eq("id", attendee.id);

  // Send magic link email (non-fatal)
  await sendAttendeeMagicLinkEmail({
    to: attendee.email,
    name: attendee.name,
    eventName: event.name,
    eventId,
    token: newToken,
  });

  await activityLogService.logActivity(supabase, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_MAGIC_LINK_REQUESTED,
    metadata: { email },
  });

  return NextResponse.json({ success: true, data: { found: true } });
}
