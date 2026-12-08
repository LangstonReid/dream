import type { SupabaseClient } from "@supabase/supabase-js";

import { escapeLikePattern } from "@/lib/sql-like";

/**
 * Marks every attendee row with this address as bounced, which stops all
 * further email to it. Used when the provider reports a hard bounce (the Resend
 * webhook) and when an SMTP server refuses the address outright, because SMTP
 * has no webhook to tell us.
 */
export async function markAddressBounced(
  admin: SupabaseClient,
  address: string,
): Promise<void> {
  const now = new Date().toISOString();
  const pattern = escapeLikePattern(address.toLowerCase());
  await admin
    .from("event_attendees")
    .update({ email_bounced_at: now })
    .ilike("email", pattern)
    .is("email_bounced_at", null);
  await admin
    .from("event_attendees")
    .update({ email_bounced_at: now })
    .ilike("notification_email", pattern)
    .is("email_bounced_at", null);
}
