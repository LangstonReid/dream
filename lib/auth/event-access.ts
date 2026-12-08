/**
 * Who may manage an event (SRS FR-ORG-1 and FR-ORG-2).
 *
 * An event belongs to an organization, and every organizer in that
 * organization can manage it, not only the one who created it. The database
 * policies apply the same rule (public.is_event_organizer); these helpers are
 * for the API routes, which check access before they touch an event.
 */

import { createAdminClient } from "@/lib/supabase/admin";

/** The two ids an access decision needs. `Event` carries both. */
export interface EventOwnership {
  organizerId: string;
  organizationId: string;
}

/** The organization this organizer belongs to, or null if they have none. */
export async function getOrganizationId(
  userId: string,
): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userId)
    .maybeSingle<{ organization_id: string }>();
  return data?.organization_id ?? null;
}

/**
 * True when the user created the event or belongs to its organization.
 * The creator is answered without a lookup.
 */
export async function isEventOrganizer(
  userId: string,
  event: EventOwnership,
): Promise<boolean> {
  if (event.organizerId === userId) return true;
  const { data } = await createAdminClient()
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", event.organizationId)
    .eq("user_id", userId)
    .maybeSingle();
  return data !== null;
}
