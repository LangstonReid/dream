import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import { APP_URL } from "@/lib/email/_brand";
import {
  type AccountLinkPurpose,
  joinUrl,
  sendAccountLinkEmail,
} from "@/lib/email/send-account-link";
import { dashboardPathForRole } from "@/lib/home-route";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/**
 * Attendee identity across events.
 *
 * `people` is the row that outlives any single event. A person becomes a
 * Supabase auth user the first time they finish onboarding (invite path,
 * email already proven) or open an emailed link (everything else). From then
 * on the normal Supabase session cookie identifies them everywhere under
 * /home. The per-event attendee cookie is still honoured for one release.
 */

export type Person = Tables<"people">;

export interface Roles {
  organizer: boolean;
  superAdmin: boolean;
  attendee: boolean;
}

export const LINK_TTL_MINUTES = 15;

// ── Reading identity ────────────────────────────────────────────────────────

/** The signed-in auth user, or null. Works in route handlers and pages. */
export async function getSessionUser() {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** The signed-in person (attendee identity), or null. */
export async function getPerson(): Promise<Person | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return personForUser(user.id, user.email);
}

export async function personForUser(
  userId: string,
  email: string | undefined,
): Promise<Person | null> {
  const admin = createAdminClient();
  const byAuth = await admin
    .from("people")
    .select("*")
    .eq("auth_user_id", userId)
    .maybeSingle();
  if (byAuth.data) return byAuth.data;
  if (!email) return null;
  // An organizer who was invited to an event has a people row by email but
  // no auth link yet. Link it now; the email is proven by the live session.
  const byEmail = await admin
    .from("people")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (!byEmail.data) return null;
  if (byEmail.data.auth_user_id === null) {
    const linked = await admin
      .from("people")
      .update({ auth_user_id: userId })
      .eq("id", byEmail.data.id)
      .select("*")
      .single();
    return linked.data ?? byEmail.data;
  }
  return byEmail.data;
}

export type PersonAuthResult =
  | { ok: true; person: Person; userId: string }
  | { ok: false; status: 401; message: string };

/** The one call every /home route and API starts with. */
export async function requirePerson(): Promise<PersonAuthResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, message: "Sign in to continue." };
  const person = await personForUser(user.id, user.email);
  if (!person)
    return { ok: false, status: 401, message: "Sign in to continue." };
  return { ok: true, person, userId: user.id };
}

export async function resolveRoles(
  userId: string,
  email: string | undefined,
): Promise<Roles> {
  const admin = createAdminClient();
  const [profile, person] = await Promise.all([
    admin
      .from("users_profiles")
      .select("user_role, is_deleted")
      .eq("id", userId)
      .maybeSingle<{ user_role: string; is_deleted: boolean | null }>(),
    personForUser(userId, email),
  ]);
  const role = profile.data?.user_role ?? null;
  return {
    organizer:
      role !== null &&
      !profile.data?.is_deleted &&
      dashboardPathForRole(role) === "/dashboard",
    superAdmin: role === "super_admin",
    attendee: person !== null,
  };
}

/**
 * Where a signed-in user lands. `/choose` when they wear both hats,
 * `/set-password` when an attendee has none yet and the flow requires one.
 */
export async function destinationFor(
  userId: string,
  email: string | undefined,
  options: { requirePassword?: boolean; next?: string | null } = {},
): Promise<string> {
  const roles = await resolveRoles(userId, email);
  const person = roles.attendee ? await personForUser(userId, email) : null;
  const safeNext = safeNextPath(options.next);

  if (options.requirePassword && person && !(await personHasPassword(person))) {
    const params = new URLSearchParams();
    if (safeNext) params.set("next", safeNext);
    return `/set-password${params.size ? `?${params}` : ""}`;
  }
  if (safeNext) return safeNext;
  if (roles.superAdmin) return "/admin";
  if (roles.organizer && roles.attendee) return "/choose";
  if (roles.organizer) return "/dashboard";
  return "/home";
}

/**
 * Where a signed-in person should be sent instead of a page meant for people
 * who are not signed in (the landing page, sign-in, join). Null when nobody is
 * signed in, or when the session has no organizer, attendee or admin role:
 * those stay on the page so a closed account cannot bounce between it and
 * Home.
 */
export async function signedInDestination(
  next?: string | null,
): Promise<string | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const roles = await resolveRoles(user.id, user.email);
  if (!roles.organizer && !roles.attendee && !roles.superAdmin) return null;
  return destinationFor(user.id, user.email, { next });
}

/** Same-origin relative paths only. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return null;
  return next;
}

// ── Creating identity ───────────────────────────────────────────────────────

/**
 * Make sure a person with this email has an auth user, creating the person
 * row if needed. Returns the person with auth_user_id set.
 */
export async function ensureAuthUser(
  email: string,
  displayName?: string | null,
): Promise<Person> {
  const admin = createAdminClient();
  const lower = email.trim().toLowerCase();

  let { data: person } = await admin
    .from("people")
    .select("*")
    .eq("email", lower)
    .maybeSingle();
  if (!person) {
    const inserted = await admin
      .from("people")
      .insert({ email: lower, display_name: displayName ?? null })
      .select("*")
      .single();
    if (inserted.error) throw new Error(inserted.error.message);
    person = inserted.data;
  }
  if (person.auth_user_id) return person;

  // An organizer with the same email already has an auth user. Link it.
  const existing = await admin.rpc("auth_user_id_for_email", {
    p_email: lower,
  });
  let authUserId = (existing.data as string | null) ?? null;

  if (!authUserId) {
    const created = await admin.auth.admin.createUser({
      email: lower,
      email_confirm: true,
      user_metadata: { kind: "attendee", name: displayName ?? undefined },
    });
    if (created.error || !created.data.user) {
      throw new Error(created.error?.message ?? "Could not create account");
    }
    authUserId = created.data.user.id;
    await logActivity(person.id, null, "account_created");
  }

  const linked = await admin
    .from("people")
    .update({ auth_user_id: authUserId })
    .eq("id", person.id)
    .select("*")
    .single();
  if (linked.error) throw new Error(linked.error.message);
  return linked.data;
}

/**
 * Mint a one-time token the browser can exchange for a session without an
 * email round trip. Only for emails already proven (an invite opened from
 * that inbox). The client calls `supabase.auth.verifyOtp({ type:
 * "magiclink", token_hash })`.
 */
export async function mintImmediateSession(email: string): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: email.toLowerCase(),
  });
  if (error || !data.properties?.hashed_token) {
    throw new Error(error?.message ?? "Could not create sign-in token");
  }
  return data.properties.hashed_token;
}

/**
 * Email a sign-in, create-password, or reset link. Always resolves; the
 * caller's HTTP response must not depend on whether the email existed.
 */
export async function sendAccountLink(
  email: string,
  purpose: "signin" | "reset",
  next: string | null = null,
): Promise<void> {
  const admin = createAdminClient();
  const lower = email.trim().toLowerCase();
  const { data: person } = await admin
    .from("people")
    .select("*")
    .eq("email", lower)
    .maybeSingle();

  // Unknown address: tell them by email so the page reveals nothing.
  if (!person) {
    const organizer = await admin.rpc("auth_user_id_for_email", {
      p_email: lower,
    });
    if (!organizer.data) {
      await sendAccountLinkEmail({
        to: lower,
        purpose: "noaccount",
        url: joinUrl(lower),
      });
      return;
    }
  }

  const withAuth = person
    ? await ensureAuthUser(lower, person.display_name)
    : null;
  const { data, error } = await admin.auth.admin.generateLink({
    type: purpose === "reset" ? "recovery" : "magiclink",
    email: lower,
  });
  if (error || !data.properties?.hashed_token) {
    console.error("generateLink failed:", error?.message);
    return;
  }

  const params = new URLSearchParams({
    token_hash: data.properties.hashed_token,
    type: purpose === "reset" ? "recovery" : "magiclink",
  });
  const safeNext = safeNextPath(next);
  if (safeNext) params.set("next", safeNext);
  const url = `${APP_URL}/sign-in/link?${params.toString()}`;

  const emailPurpose: AccountLinkPurpose =
    purpose === "reset"
      ? "reset"
      : withAuth && !(await personHasPassword(withAuth))
        ? "setpassword"
        : "signin";

  let eventName: string | null = null;
  if (withAuth?.last_event_id) {
    const { data: event } = await admin
      .from("events")
      .select("name")
      .eq("id", withAuth.last_event_id)
      .maybeSingle<{ name: string }>();
    eventName = event?.name ?? null;
  }

  const emailType =
    emailPurpose === "reset"
      ? "account_reset"
      : emailPurpose === "setpassword"
        ? "account_setpassword"
        : "account_signin";
  if (withAuth) {
    const attendeeRow = await admin
      .from("event_attendees")
      .select("id")
      .eq("person_id", withAuth.id)
      .limit(1)
      .maybeSingle<{ id: string }>();
    await orchestrateEmailSend(admin, {
      attendeeId: attendeeRow.data?.id,
      userId: attendeeRow.data
        ? undefined
        : (withAuth.auth_user_id ?? undefined),
      emailType,
      allowResend: true,
      send: () =>
        sendAccountLinkEmail({
          to: lower,
          purpose: emailPurpose,
          url,
          eventName,
        }),
    });
  } else {
    await sendAccountLinkEmail({ to: lower, purpose: emailPurpose, url });
  }
}

/**
 * An organizer registers with an email and a password, and that password is
 * kept by the login, not by the `people` row. Becoming an attendee later (an
 * invite, or joining their own event) adds a `people` row with no
 * `password_set_at`, so reading that column alone would call them passwordless
 * and send them through "set your password" again. An organizer is a login
 * that has a profile row and an email identity: attendee logins carry no
 * profile, and a Google-only login has no email identity.
 */
async function hasOrganizerPassword(email: string): Promise<boolean> {
  const admin = createAdminClient();
  const found = await admin.rpc("auth_user_id_for_email", {
    p_email: email.trim().toLowerCase(),
  });
  const userId = found.data as string | null;
  if (!userId) return false;
  const profile = await admin
    .from("users_profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle<{ id: string }>();
  if (!profile.data) return false;
  const { data } = await admin.auth.admin.getUserById(userId);
  return (data?.user?.identities ?? []).some(
    (identity) => identity.provider === "email",
  );
}

/** Whether this person can sign in with a password, whichever way it was set. */
export async function personHasPassword(
  person: Pick<Person, "email" | "password_set_at">,
): Promise<boolean> {
  if (person.password_set_at) return true;
  return hasOrganizerPassword(person.email);
}

/** Does this email have a Dream account with a password? */
export async function passwordModeFor(
  email: string,
): Promise<"password" | "link"> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("people")
    .select("password_set_at")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle<{ password_set_at: string | null }>();
  if (data?.password_set_at) return "password";
  // Organizers always have a password, with or without an attendee row.
  if (await hasOrganizerPassword(email)) return "password";
  return "link";
}

// ── Activity log ────────────────────────────────────────────────────────────

export type ActivityKind =
  | "invited"
  | "joined"
  | "matched"
  | "accepted"
  | "introduced"
  | "replied"
  | "account_created"
  | "password_set"
  | "entry_added";

export async function logActivity(
  personId: string,
  eventId: string | null,
  kind: ActivityKind,
  otherFirstName?: string | null,
): Promise<void> {
  const admin = createAdminClient();
  await admin.from("attendee_activity").insert({
    person_id: personId,
    event_id: eventId,
    kind,
    other_first_name: otherFirstName ?? null,
  });
}

/** Resolve a person from a request's session cookies (API routes). */
export async function personFromRequest(
  _request: NextRequest,
): Promise<Person | null> {
  return getPerson();
}
