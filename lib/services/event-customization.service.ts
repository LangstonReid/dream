/**
 * Reads and publishes an event's customization (SRS 3.4).
 *
 * Both calls use the admin client: attendee pages have no session to read
 * with, and publishing has to write the customization row and the event's
 * accent colour and logo together. Callers verify the organizer first.
 */

import {
  applyCustomization,
  type PublishedCustomization,
} from "@/lib/organizer/customization";
import type { PublishCustomizationInput } from "@/lib/organizer/customization-schema";
import { defaultSetup, type EventSetup } from "@/lib/organizer/setup-defaults";
import { suggestedGivesFromEvent } from "@/lib/organizer/suggested-gives";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.gen";

/** The published customization, or null when the event uses the Dream defaults. */
export async function getPublishedCustomization(
  eventId: string,
): Promise<PublishedCustomization | null> {
  const { data } = await createAdminClient()
    .from("event_customization")
    .select(
      "look, words, categories, details, questions, matching, version, published_at",
    )
    .eq("event_id", eventId)
    .maybeSingle();
  if (!data) return null;
  return {
    look: data.look as PublishedCustomization["look"],
    words: data.words as PublishedCustomization["words"],
    categories: data.categories as PublishedCustomization["categories"],
    details: data.details as PublishedCustomization["details"],
    questions: data.questions as PublishedCustomization["questions"],
    matching: data.matching as PublishedCustomization["matching"],
    version: data.version,
    publishedAt: data.published_at,
  };
}

/** Publishes one version and returns its number. */
export async function publishCustomization(
  eventId: string,
  userId: string,
  input: PublishCustomizationInput,
): Promise<{ version: number | null; error: string | null }> {
  const { data, error } = await createAdminClient().rpc(
    "publish_event_customization",
    {
      p_event_id: eventId,
      p_look: input.look as unknown as Json,
      p_words: input.words as unknown as Json,
      p_categories: input.categories as unknown as Json,
      p_details: input.details as unknown as Json,
      p_questions: input.questions as unknown as Json,
      p_matching: input.matching as unknown as Json,
      p_user_id: userId,
    },
  );
  if (error) return { version: null, error: error.message };
  return { version: data, error: null };
}

const LOGO_BUCKET = "cover-images";
const PUBLIC_PREFIX = `/storage/v1/object/public/${LOGO_BUCKET}/`;

/**
 * Deletes the logo a save replaced, so the public bucket does not keep every
 * logo an organizer ever tried. Only files this event's logo route wrote are
 * touched, and a failure is ignored: a leftover file is harmless.
 */
export async function removeReplacedLogo(
  eventId: string,
  previousUrl: string | null | undefined,
  nextUrl: string | null,
): Promise<void> {
  if (!previousUrl || previousUrl === nextUrl) return;
  try {
    const { pathname } = new URL(previousUrl);
    if (!pathname.startsWith(PUBLIC_PREFIX)) return;
    const path = pathname.slice(PUBLIC_PREFIX.length);
    if (!path.startsWith(`events/${eventId}/logo-`)) return;
    await createAdminClient().storage.from(LOGO_BUCKET).remove([path]);
  } catch {
    // Best effort.
  }
}

/**
 * An event's setup as an attendee sees it: the Dream defaults with whatever
 * the organizer published laid over them, so the page never has to check for a
 * field the organizer left alone.
 */
export async function getAttendeeSetup(
  eventId: string,
  event: {
    name: string;
    accent_color?: string | null;
    logo_url?: string | null;
  },
): Promise<EventSetup> {
  const admin = createAdminClient();
  const [published, { data: row }] = await Promise.all([
    getPublishedCustomization(eventId),
    admin
      .from("events")
      .select("host_name, location, description, attendee_cap, suggested_gives")
      .eq("id", eventId)
      .maybeSingle(),
  ]);
  return applyCustomization(
    defaultSetup({
      name: event.name,
      slug: eventId,
      primary: event.accent_color,
      logoUrl: event.logo_url,
      hostName: row?.host_name,
      location: row?.location,
      description: row?.description,
      capacity: row?.attendee_cap,
      suggestedGives: suggestedGivesFromEvent(
        row?.suggested_gives as Parameters<typeof suggestedGivesFromEvent>[0],
      ),
    }),
    published,
  );
}
