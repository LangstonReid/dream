/**
 * The host's profile as an attendee sees it on the event page (SRS FR-PRO-1):
 * photo, name, organization, short bio and contact details, all written by the
 * organizer on their account page.
 *
 * Callers must already have confirmed the viewer is an attendee of this event.
 * This reads with the service role and returns only the fields an organizer
 * chose to share, never an email address they did not put on the profile.
 */

import { resolveHostName } from "@/lib/organizer/host-name";
import { safeHref } from "@/lib/safe-href";
import { createAdminClient } from "@/lib/supabase/admin";

export interface HostCard {
  /** The event's own host name, else the organizer's, else their name. */
  displayName: string;
  photoUrl: string | null;
  organizationName: string | null;
  bio: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
}

export async function loadHostCard(eventId: string): Promise<HostCard | null> {
  const admin = createAdminClient();
  const { data: event } = await admin
    .from("events")
    .select("organizer_id, organization_id, host_name")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return null;

  const [profile, organization] = await Promise.all([
    admin
      .from("users_profiles")
      .select(
        "name, host_name, photo_url, bio, contact_email, contact_phone, personal_link",
      )
      .eq("id", event.organizer_id)
      .maybeSingle(),
    admin
      .from("organizations")
      .select("name")
      .eq("id", event.organization_id)
      .maybeSingle(),
  ]);

  const displayName = resolveHostName(
    event.host_name,
    profile.data?.host_name,
    profile.data?.name,
  );
  if (!displayName) return null;

  return {
    displayName,
    photoUrl: profile.data?.photo_url ?? null,
    organizationName: organization.data?.name ?? null,
    bio: profile.data?.bio ?? null,
    contactEmail: profile.data?.contact_email ?? null,
    contactPhone: profile.data?.contact_phone ?? null,
    website: safeHref(profile.data?.personal_link),
  };
}
