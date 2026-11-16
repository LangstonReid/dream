import { type NextRequest, NextResponse } from "next/server";
import { withAttendeeCookie } from "@/lib/auth/attendee";
import { googleDisplayName, isVerifiedGoogleUser } from "@/lib/auth/google";
import { getSessionUser } from "@/lib/auth/person";
import { eventClosed } from "@/lib/copy/event-closed";
import { limitRequest, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { activityLogService } from "@/lib/services";
import { escapeLikePattern } from "@/lib/sql-like";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

interface Body {
  name?: string;
  email?: string;
  /**
   * Join as the person signed in with Google, taking name and email from that
   * session instead of from this body. Only a verified Google address passes.
   */
  useSession?: boolean;
}

interface PublicJoinResult {
  /** Null when the email already belongs to an onboarded attendee. */
  token: string | null;
  attendeeId: string | null;
  /** The name and email the attendee row holds, as the server settled them. */
  name?: string;
  email?: string;
  /** True if a matching attendee already existed for this email. */
  existing: boolean;
  /** True if that attendee has already finished onboarding. */
  onboarded: boolean;
  /** True if the address was invited, so only the invite link opens it. */
  invited?: boolean;
}

const TOKEN_EXPIRY_MS = 12 * 60 * 60 * 1000;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Public event-join endpoint backing the shareable invite link. Creates (or
 * revives) an attendee record for the submitted name + email and returns a
 * fresh token the caller can use to enter the onboarding flow.
 *
 * Security notes
 *  - Uses the admin client so RLS is bypassed, but only for events whose
 *    status is 'active'. Draft and closed events are rejected.
 *  - If an attendee with that email already exists for the event, we rotate
 *    their token instead of inserting a duplicate row.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<PublicJoinResult>>> {
  const { eventId } = await params;

  const wait = await limitRequest(request, "public-join", {
    perIp: [20, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Too many requests. Try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  let name = body.name?.trim();
  let email = body.email ? normalizeEmail(body.email) : "";
  // An address typed into a form is unproven. One Google has vouched for is.
  let emailVerified = false;

  if (body.useSession === true) {
    const user = await getSessionUser();
    if (!user || !isVerifiedGoogleUser(user) || !user.email) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Sign in with Google to continue.",
        },
        { status: 401 },
      );
    }
    email = normalizeEmail(user.email);
    name = googleDisplayName(user) ?? name ?? email.split("@")[0];
    emailVerified = true;
  }

  if (!name || name.length < 2) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Please enter your full name (at least 2 characters).",
      },
      { status: 400 },
    );
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailPattern.test(email)) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Please enter a valid email address.",
      },
      { status: 400 },
    );
  }

  const perEmail = await rateLimit(`public-join:email:${email}`, 10, 60 * 60);
  if (!perEmail.ok) return tooManyRequests(perEmail.retryAfterSeconds);

  const admin = createAdminClient();

  const { data: event } = await admin
    .from("events")
    .select("id, status, tenant_id, organizer_id, attendee_cap")
    .eq("id", eventId)
    .single();

  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found." },
      { status: 404 },
    );
  }
  if (event.status !== "active") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          event.status === "archived"
            ? eventClosed.api.joinRefused
            : "This event is not currently accepting registrations.",
      },
      { status: 422 },
    );
  }

  // If an attendee with this email already exists, rotate their token so the
  // link works even after expiry. If they've already onboarded, send them
  // straight through with the existing token.
  const { data: existing } = await admin
    .from("event_attendees")
    .select("id, token, onboarding_completed, email_verified")
    .eq("event_id", eventId)
    .ilike("email", escapeLikePattern(email))
    .maybeSingle<
      Pick<
        DbAttendee,
        "id" | "token" | "onboarding_completed" | "email_verified"
      >
    >();

  if (existing) {
    if (existing.onboarding_completed) {
      // Never hand an onboarded attendee's live token to whoever typed their
      // email. Tell the client the account exists; it routes to the sign-in
      // link flow, which proves ownership of the inbox.
      return NextResponse.json({
        data: {
          token: null,
          attendeeId: null,
          existing: true,
          onboarded: true,
        },
        success: true,
      });
    }
    // An address the organizer invited is already proven: whoever opens the
    // invite is that person. Typing it on the shared link proves nothing, so it
    // must not hand out that row's token, which would let the typist finish as
    // the invited person. Only the invite link, or Google for that address,
    // opens it.
    if (existing.email_verified && !emailVerified) {
      return NextResponse.json({
        data: {
          token: null,
          attendeeId: null,
          existing: true,
          onboarded: false,
          invited: true,
        },
        success: true,
      });
    }
    const token = crypto.randomUUID();
    const tokenExpiresAt = new Date(Date.now() + TOKEN_EXPIRY_MS).toISOString();
    const { error: updateError } = await admin
      .from("event_attendees")
      .update({
        token,
        token_expires_at: tokenExpiresAt,
        ...(emailVerified ? { email_verified: true } : {}),
      })
      .eq("id", existing.id);

    if (updateError) {
      return NextResponse.json(
        { data: null, success: false, message: updateError.message },
        { status: 500 },
      );
    }
    return withAttendeeCookie(
      NextResponse.json({
        data: {
          token,
          attendeeId: existing.id,
          name,
          email,
          existing: true,
          onboarded: false,
        },
        success: true,
      }),
      eventId,
      token,
    );
  }

  // Enforce attendee cap if one is set.
  if (event.attendee_cap) {
    const { count } = await admin
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId);
    if ((count ?? 0) >= event.attendee_cap) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "This event is full. Please contact the organizer.",
        },
        { status: 422 },
      );
    }
  }

  const token = crypto.randomUUID();
  const tokenExpiresAt = new Date(Date.now() + TOKEN_EXPIRY_MS).toISOString();

  const { data: inserted, error: insertError } = await admin
    .from("event_attendees")
    .insert({
      event_id: eventId,
      tenant_id: event.tenant_id ?? event.organizer_id,
      name,
      email,
      token,
      token_expires_at: tokenExpiresAt,
      // Typed by the attendee, not sent by the organizer: unproven until they
      // open the link we email after Finish. Google has already proven it.
      email_verified: emailVerified,
    })
    .select("id, token")
    .single<{ id: string; token: string }>();

  if (insertError || !inserted) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: insertError?.message ?? "Could not create attendee.",
      },
      { status: 500 },
    );
  }

  // Surface self-service joins in the organizer activity feed. Best-effort, // failure here must not block the attendee from entering onboarding.
  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: inserted.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_INVITE_CLICKED,
    metadata: { via: "public_join_link" },
  });

  return withAttendeeCookie(
    NextResponse.json({
      data: {
        token: inserted.token,
        attendeeId: inserted.id,
        name,
        email,
        existing: false,
        onboarded: false,
      },
      success: true,
    }),
    eventId,
    inserted.token,
  );
}
