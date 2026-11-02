/**
 * Proving an address, and what that switches on.
 *
 * A guest who typed their own address on the shared link finishes onboarding
 * as pending: saved, but not counted, not matched, not shown in any account
 * and not emailed. Opening a link that reached that inbox, or signing in with
 * Google, proves the address. These two steps run then.
 *
 *   markEmailVerified           flips every pending row for the address. Fast
 *                               and awaited, so the page the person lands on
 *                               already shows the event.
 *   activateVerifiedAttendees   the slower follow-up, run after the response:
 *                               ties the row to the account, replaces the
 *                               session token the typist's browser holds,
 *                               sends the dashboard email and queues matching.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { embedAttendeeSources } from "@/lib/ai-matching/embed";
import { ATTENDEE_COOKIE_MAX_AGE_S } from "@/lib/auth/attendee";
import { ensureAuthUser, logActivity } from "@/lib/auth/person";
import { notifyOnboardingComplete } from "@/lib/email/organizer-notifications";
import { sendDashboardReady } from "@/lib/services/dashboard-ready.service";
import { escapeLikePattern } from "@/lib/sql-like";

export interface VerifiedAttendee {
  id: string;
  event_id: string;
  name: string;
  email: string;
  person_id: string | null;
  onboarding_completed: boolean;
  notification_email: string | null;
  token: string;
}

const COLUMNS =
  "id, event_id, name, email, person_id, onboarding_completed, notification_email, token";

/** Marks every pending row for this address as verified and returns them. */
export async function markEmailVerified(
  supabase: SupabaseClient,
  email: string,
): Promise<VerifiedAttendee[]> {
  const address = email.trim().toLowerCase();
  if (!address) return [];
  const { data, error } = await supabase
    .from("event_attendees")
    .update({ email_verified: true })
    .ilike("email", escapeLikePattern(address))
    .eq("email_verified", false)
    .select(COLUMNS)
    .returns<VerifiedAttendee[]>();
  if (error) {
    console.error("Marking an address verified failed:", error.message);
    return [];
  }
  return data ?? [];
}

async function activateOne(
  supabase: SupabaseClient,
  row: VerifiedAttendee,
  rotateToken: boolean,
): Promise<void> {
  const { data: profile } = await supabase
    .from("attendee_profiles")
    .select("full_name, phone")
    .eq("attendee_id", row.id)
    .maybeSingle<{ full_name: string; phone: string | null }>();
  const fullName = profile?.full_name ?? row.name;

  const person = await ensureAuthUser(row.email.toLowerCase(), fullName);
  await supabase
    .from("people")
    .update({
      last_event_id: row.event_id,
      first_event_id: person.first_event_id ?? row.event_id,
      display_name: person.display_name ?? fullName,
      phone: person.phone ?? profile?.phone ?? null,
    })
    .eq("id", person.id);

  // The token the typist's browser holds must stop working: the link we are
  // about to send carries a session for the real owner of this address.
  const sessionToken = rotateToken ? crypto.randomUUID() : row.token;
  await supabase
    .from("event_attendees")
    .update({
      person_id: row.person_id ?? person.id,
      ...(rotateToken
        ? {
            token: sessionToken,
            token_expires_at: new Date(
              Date.now() + ATTENDEE_COOKIE_MAX_AGE_S * 1000,
            ).toISOString(),
          }
        : {}),
    })
    .eq("id", row.id);

  await logActivity(person.id, row.event_id, "joined");
  await sendDashboardReady(supabase, {
    attendeeId: row.id,
    eventId: row.event_id,
    email: row.email,
    name: row.name,
    fullName,
    notificationEmail: row.notification_email,
    sessionToken,
  });
  await embedAttendeeSources(supabase, row.event_id, row.id);
  // The organizers hear about them now, not when they typed the address.
  await notifyOnboardingComplete(row.event_id, row.id);
}

/**
 * Runs the follow-up for rows that had already finished onboarding. A row that
 * is still partway through has nothing to switch on yet: it joins in when it
 * finishes, because it is now verified. One failure never stops the others.
 */
export async function activateVerifiedAttendees(
  supabase: SupabaseClient,
  rows: VerifiedAttendee[],
  options: { rotateToken?: boolean } = {},
): Promise<void> {
  for (const row of rows) {
    if (!row.onboarding_completed) continue;
    try {
      await activateOne(supabase, row, options.rotateToken ?? true);
    } catch (err) {
      console.error("Activating a verified attendee failed:", err);
    }
  }
}
