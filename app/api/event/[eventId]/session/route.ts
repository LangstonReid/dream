import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import {
  ATTENDEE_COOKIE_MAX_AGE_S,
  attendeeCookieOptions,
  findAttendeeByToken,
} from "@/lib/auth/attendee";
import { ensureAuthUser, mintImmediateSession } from "@/lib/auth/person";
import { supabaseEnv } from "@/lib/constants/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Turn a credential in a link into the HttpOnly attendee cookie, then redirect
 * to a clean URL.
 *
 * Two kinds of link land here:
 *   ?token=   the legacy invite or dashboard token, from already-sent emails
 *   ?login=   a short-lived sign-in link from /attendee-magic-link; redeeming
 *             it issues a fresh 30-day session token and clears the login token
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> },
): Promise<NextResponse> {
  const { eventId } = await params;
  const token = request.nextUrl.searchParams.get("token");
  const login = request.nextUrl.searchParams.get("login");
  const next = request.nextUrl.searchParams.get("next") ?? `/event/${eventId}`;

  const safeNext =
    next.startsWith(`/event/${eventId}`) && !next.startsWith("//")
      ? next
      : `/event/${eventId}`;
  const target = new URL(safeNext, request.nextUrl.origin);
  target.searchParams.delete("token");
  target.searchParams.delete("login");

  let sessionToken: string | null = null;
  let failure: "expired" | "invalid" | null = null;

  if (login) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("event_attendees")
      .select("id, login_token_expires_at")
      .eq("event_id", eventId)
      .eq("login_token", login)
      .maybeSingle();
    if (!data) {
      failure = "invalid";
    } else if (
      !data.login_token_expires_at ||
      new Date(data.login_token_expires_at) < new Date()
    ) {
      failure = "expired";
    } else {
      sessionToken = randomUUID();
      await admin
        .from("event_attendees")
        .update({
          token: sessionToken,
          token_expires_at: new Date(
            Date.now() + ATTENDEE_COOKIE_MAX_AGE_S * 1000,
          ).toISOString(),
          login_token: null,
          login_token_expires_at: null,
        })
        .eq("id", data.id);
    }
  } else {
    const result = await findAttendeeByToken(eventId, token);
    if (result.ok) sessionToken = token;
    else failure = result.status === 410 ? "expired" : "invalid";
  }

  if (!sessionToken) {
    target.searchParams.set("link", failure ?? "invalid");
    return NextResponse.redirect(target);
  }

  const response = NextResponse.redirect(target);
  const { name, ...options } = attendeeCookieOptions(eventId);
  response.cookies.set(name, sessionToken, options);

  // A link that reached this inbox proves the address. Give the person a
  // Dream session on the same response so old emails land signed in and the
  // dashboard page can hand them to Home.
  try {
    const admin = createAdminClient();
    const { data: row } = await admin
      .from("event_attendees")
      .select("email, name, onboarding_completed")
      .eq("event_id", eventId)
      .eq("token", sessionToken)
      .maybeSingle<{
        email: string;
        name: string;
        onboarding_completed: boolean;
      }>();
    if (row?.onboarding_completed) {
      const person = await ensureAuthUser(row.email, row.name);
      const tokenHash = await mintImmediateSession(person.email);
      const {
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: key,
      } = supabaseEnv();
      const supabase = createServerClient(url, key, {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (cookiesToSet) => {
            for (const { name: n, value, options: o } of cookiesToSet) {
              response.cookies.set(n, value, o);
            }
          },
        },
      });
      await supabase.auth.verifyOtp({
        type: "magiclink",
        token_hash: tokenHash,
      });
    }
  } catch (err) {
    console.error("Dream session from legacy link failed:", err);
  }
  return response;
}
