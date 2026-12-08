/**
 * Google sign-in, server side.
 *
 * Google proves who someone is, so it can stand in for typing an email and
 * following a link. It does not decide what kind of account they have. An
 * organizer keeps the organizer flow; anyone else is an attendee, tied to
 * their `people` row by email, and created on the spot if they have none.
 */

import type { User } from "@supabase/supabase-js";
import { escapeLikePattern } from "@/lib/sql-like";

import { createAdminClient } from "@/lib/supabase/admin";

import { logActivity, personForUser } from "./person";

/**
 * Only an address Google has verified may be trusted. An unverified one could
 * be claimed by someone who does not own the inbox, and the email is what ties
 * a sign-in to an existing account.
 */
export function isVerifiedGoogleUser(user: User): boolean {
  return (
    Boolean(user.email) &&
    Boolean(user.email_confirmed_at) &&
    (user.identities ?? []).some((identity) => identity.provider === "google")
  );
}

/** The name on the Google account, if it shared one. */
export function googleDisplayName(user: User): string | null {
  const meta = user.user_metadata ?? {};
  const raw: unknown = meta.full_name ?? meta.name;
  return typeof raw === "string" && raw.trim()
    ? raw.trim().slice(0, 120)
    : null;
}

/**
 * Organizers register with an email and password, so their login has an email
 * identity. A login that only ever used Google is not one, whatever profile
 * row exists for it: a database trigger once gave every new login a profile,
 * and that must not turn a Google sign-in into organizer access.
 */
export function hasPasswordLogin(user: User): boolean {
  return (user.identities ?? []).some(
    (identity) => identity.provider === "email",
  );
}

/**
 * A Google-only login that still has a profile row got it from the old signup
 * trigger. The row reads as organizer access everywhere else, so remove it.
 * Skipped for a non-default role or an owner of events, which are not that
 * trigger's doing and need a person to look at them.
 */
async function dropStaleProfile(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<void> {
  const events = await admin
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("organizer_id", userId);
  if (events.error || (events.count ?? 0) > 0) return;
  await admin
    .from("users_profiles")
    .delete()
    .eq("id", userId)
    .eq("user_role", "user");
}

export type GoogleAccount =
  | { kind: "organizer" }
  | { kind: "attendee"; created: boolean }
  /**
   * The address belongs to an organizer account, but this Google sign-in is a
   * different login. Supabase normally merges them; when it has not, making an
   * attendee account here would shadow the organizer's, so we stop instead.
   */
  | { kind: "organizer_email_not_linked" };

/**
 * Work out what a verified Google user is, creating the attendee account when
 * they have none. Never creates an organizer: those register separately.
 */
export async function resolveGoogleAccount(user: User): Promise<GoogleAccount> {
  const admin = createAdminClient();

  const profile = await admin
    .from("users_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle<{ id: string }>();
  if (profile.data && hasPasswordLogin(user)) return { kind: "organizer" };
  if (profile.data) await dropStaleProfile(admin, user.id);

  const email = (user.email ?? "").toLowerCase();
  const organizerWithEmail = await admin
    .from("users_profiles")
    .select("id")
    .ilike("email", escapeLikePattern(email))
    .neq("id", user.id)
    .maybeSingle<{ id: string }>();
  if (organizerWithEmail.data) return { kind: "organizer_email_not_linked" };

  const existing = await personForUser(user.id, email);
  let created = false;

  if (!existing) {
    const inserted = await admin
      .from("people")
      .insert({
        email,
        display_name: googleDisplayName(user),
        auth_user_id: user.id,
      })
      .select("id")
      .single<{ id: string }>();
    if (inserted.error) {
      // Two tabs finishing at once: the other one made the row. Use it.
      if (inserted.error.code !== "23505") {
        throw new Error(inserted.error.message);
      }
      if (!(await personForUser(user.id, email))) {
        throw new Error(inserted.error.message);
      }
    } else {
      created = true;
      await logActivity(inserted.data.id, null, "account_created");
    }
  }

  // Attendee auth users carry kind = "attendee" and no users_profiles row.
  if (user.user_metadata?.kind !== "attendee") {
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, kind: "attendee" },
    });
  }

  return { kind: "attendee", created };
}
