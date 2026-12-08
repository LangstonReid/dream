import type { NextRequest, NextResponse } from "next/server";

import { getPerson } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbAttendee } from "@/types/database";

/**
 * Attendee authentication.
 *
 * An attendee's credential is a per-event token. It used to travel only as
 * `?token=` in every URL, which leaked it through browser history, Referer
 * headers, and logs. It now lives in an HttpOnly cookie scoped to the event.
 * `?token=` is still accepted for one release so links in already-sent
 * emails keep working; the page that receives it sets the cookie and
 * redirects to a clean URL.
 *
 * Every route that acts on behalf of an attendee must use these helpers.
 * They enforce expiry and event membership in one place.
 */

export const ATTENDEE_COOKIE_PREFIX = "dream_attendee_";
export const ATTENDEE_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 30;

export function attendeeCookieName(eventId: string): string {
  return `${ATTENDEE_COOKIE_PREFIX}${eventId}`;
}

export function attendeeCookieOptions(eventId: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: `/`,
    maxAge: ATTENDEE_COOKIE_MAX_AGE_S,
    // Path is "/" rather than `/event/${eventId}` because the API routes that
    // need the cookie live under /api, not under the event's page path.
    name: attendeeCookieName(eventId),
  };
}

/**
 * Resolve the token for this request: an explicit value (body or form field)
 * wins, then the event cookie, then the legacy `?token=` query parameter.
 */
export function getAttendeeToken(
  request: NextRequest,
  eventId: string,
  explicit?: string | null,
): string | null {
  if (explicit) return explicit;
  const fromCookie = request.cookies.get(attendeeCookieName(eventId))?.value;
  if (fromCookie) return fromCookie;
  return request.nextUrl.searchParams.get("token");
}

export type AttendeeAuthResult =
  | { ok: true; attendee: DbAttendee }
  | { ok: false; status: 401 | 410; message: string };

/**
 * Look up an attendee by event and token, enforcing expiry.
 * Uses the admin client because event_attendees no longer has a public
 * SELECT policy (that policy exposed every token to anyone).
 */
export async function findAttendeeByToken(
  eventId: string,
  token: string | null | undefined,
): Promise<AttendeeAuthResult> {
  if (!token) return findAttendeeBySession(eventId);

  const admin = createAdminClient();
  const { data } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", token)
    .maybeSingle();

  // A token that matches no row is usually a leftover cookie from an attendee
  // row that was since removed or whose token was rotated. A signed-in person
  // is still themselves, so fall back to their account before refusing.
  if (!data) return findAttendeeBySession(eventId);

  if (data.token_expires_at && new Date(data.token_expires_at) < new Date()) {
    return {
      ok: false,
      status: 410,
      message: "This link has expired. Ask your host for a new one.",
    };
  }

  return { ok: true, attendee: data as DbAttendee };
}

/**
 * Dream account path. A signed-in person is an attendee of every event that
 * has an event_attendees row linked to them. This is what makes the
 * per-event routes work from /home without a per-event cookie.
 */
export async function findAttendeeBySession(
  eventId: string,
): Promise<AttendeeAuthResult> {
  let person: Awaited<ReturnType<typeof getPerson>> = null;
  try {
    person = await getPerson();
  } catch {
    person = null;
  }
  if (!person) return { ok: false, status: 401, message: "Unauthorized" };
  const admin = createAdminClient();
  const { data } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("person_id", person.id)
    // A row made with an address nobody has proved is not this person's.
    .eq("email_verified", true)
    .maybeSingle();
  if (!data) return { ok: false, status: 401, message: "Unauthorized" };
  return { ok: true, attendee: data as DbAttendee };
}

/**
 * The one call most attendee routes need: token from request, attendee row
 * back, or a status and message to return.
 */
export async function authenticateAttendee(
  request: NextRequest,
  eventId: string,
  explicitToken?: string | null,
): Promise<AttendeeAuthResult> {
  return findAttendeeByToken(
    eventId,
    getAttendeeToken(request, eventId, explicitToken),
  );
}

/**
 * Compatibility shape for routes written against the raw Supabase query.
 * Returns `{ data: attendee | null }` with expiry enforced, so a route can swap
 * its inline lookup for this call without restructuring.
 */
export async function findAttendeeRow(
  eventId: string,
  token: string | null | undefined,
  options: { allowExpired?: boolean } = {},
): Promise<{ data: DbAttendee | null; expired: boolean }> {
  if (!token) {
    const bySession = await findAttendeeBySession(eventId);
    return { data: bySession.ok ? bySession.attendee : null, expired: false };
  }
  if (options.allowExpired) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("event_attendees")
      .select("*")
      .eq("event_id", eventId)
      .eq("token", token)
      .maybeSingle();
    const expired = Boolean(
      data?.token_expires_at && new Date(data.token_expires_at) < new Date(),
    );
    return { data: (data as DbAttendee | null) ?? null, expired };
  }
  const result = await findAttendeeByToken(eventId, token);
  if (result.ok) return { data: result.attendee, expired: false };
  return { data: null, expired: result.status === 410 };
}

/**
 * For server components: resolve the attendee token from the cookie, or, when a
 * legacy `?token=` is present, return the URL of the exchange route so the page
 * can redirect through it (cookies cannot be set from a server component).
 */
export function resolvePageToken(
  eventId: string,
  queryToken: string | undefined,
  cookieToken: string | undefined,
  nextPath: string,
): { token: string | null; redirectTo: string | null } {
  if (queryToken) {
    const params = new URLSearchParams({ token: queryToken, next: nextPath });
    return {
      token: null,
      redirectTo: `/api/event/${eventId}/session?${params.toString()}`,
    };
  }
  return { token: cookieToken ?? null, redirectTo: null };
}

/** Attach the attendee cookie to an API response. */
export function withAttendeeCookie<T extends NextResponse>(
  response: T,
  eventId: string,
  token: string,
): T {
  const { name, ...options } = attendeeCookieOptions(eventId);
  response.cookies.set(name, token, options);
  return response;
}
