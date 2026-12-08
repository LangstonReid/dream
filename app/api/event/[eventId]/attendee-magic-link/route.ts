import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { sendAttendeeMagicLinkEmail } from "@/lib/email/send-attendee-magic-link";
import { limitRequest } from "@/lib/rate-limit";
import { activityLogService } from "@/lib/services";
import { escapeLikePattern } from "@/lib/sql-like";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const LOGIN_LINK_TTL_MINUTES = 15;

/**
 * Send an attendee a sign-in link for one event.
 *
 * The response is identical whether or not the email is known, so this route
 * cannot be used to learn who attended. The link carries a short-lived
 * login_token, redeemed by /api/event/[eventId]/session, which issues the
 * real session cookie. The attendee's existing session is untouched.
 */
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

  const wait = await limitRequest(req, "attendee-magic-link", {
    perIp: [10, 60 * 60],
    perKey: [email, 5, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many requests. Try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  const uniform = NextResponse.json({ success: true });
  const supabase = createAdminClient();

  const { data: event } = await supabase
    .from("events")
    .select("name, status")
    .eq("id", eventId)
    .maybeSingle();

  if (!event || event.status !== "active") return uniform;

  const { data: attendee } = await supabase
    .from("event_attendees")
    .select("id, name, email, onboarding_completed")
    .eq("event_id", eventId)
    .ilike("email", escapeLikePattern(email))
    .eq("onboarding_completed", true)
    .maybeSingle();

  if (!attendee) return uniform;

  const loginToken = randomUUID();
  const expiresAt = new Date(
    Date.now() + LOGIN_LINK_TTL_MINUTES * 60 * 1000,
  ).toISOString();

  await supabase
    .from("event_attendees")
    .update({ login_token: loginToken, login_token_expires_at: expiresAt })
    .eq("id", attendee.id);

  await sendAttendeeMagicLinkEmail({
    to: attendee.email,
    name: attendee.name,
    eventName: event.name,
    eventId,
    loginToken,
  });

  await activityLogService.logActivity(supabase, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_MAGIC_LINK_REQUESTED,
    metadata: {},
  });

  return uniform;
}
