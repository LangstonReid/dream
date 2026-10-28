/**
 * The editor's side of saving a customization (FR-CUS-3).
 *
 * Save is two steps: a logo picked in this session is still a data URL in the
 * draft, so it is uploaded first, and then Look and Words are published
 * together. Nothing is sent until the organizer presses Save, so unsaved edits
 * never reach attendees.
 */

import { eventSetup as copy } from "@/lib/copy/event-setup";
import type { PublishedCustomization } from "./customization";
import type { EventSetup } from "./setup-defaults";

export type SaveResult =
  | { ok: true; setup: EventSetup; notice: string | null }
  | { ok: false; message: string };

interface Envelope<T> {
  success: boolean;
  data: T | null;
  message?: string;
}

/**
 * What attendees currently see. "absent" means nothing was ever published and
 * the Dream defaults apply; "failed" means we could not find out, which must
 * never be treated as absent: saving over it would publish the defaults on top
 * of wording the organizer already wrote.
 */
export type LoadResult =
  | { status: "loaded"; published: PublishedCustomization }
  | { status: "absent" }
  | { status: "failed" };

export async function loadPublished(eventId: string): Promise<LoadResult> {
  try {
    const res = await fetch(`/api/events/${eventId}/customization`);
    const json = (await res.json()) as Envelope<PublishedCustomization>;
    if (!res.ok || !json.success) return { status: "failed" };
    return json.data
      ? { status: "loaded", published: json.data }
      : { status: "absent" };
  } catch {
    return { status: "failed" };
  }
}

async function uploadLogo(
  eventId: string,
  dataUrl: string,
): Promise<{ url: string } | { message: string }> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const body = new FormData();
    body.append("file", blob, "logo");
    const res = await fetch(`/api/events/${eventId}/logo`, {
      method: "POST",
      body,
    });
    const json = (await res.json()) as Envelope<{ url: string }>;
    if (json.success && json.data) return { url: json.data.url };
    return { message: json.message ?? copy.logo.upload_failed };
  } catch {
    return { message: copy.logo.upload_failed };
  }
}

/** Publishes every section of the editor. */
export async function publishSetup(
  eventId: string,
  setup: EventSetup,
): Promise<SaveResult> {
  let logoUrl = setup.look.logoUrl;
  if (logoUrl?.startsWith("data:")) {
    const uploaded = await uploadLogo(eventId, logoUrl);
    if ("message" in uploaded) return { ok: false, message: uploaded.message };
    logoUrl = uploaded.url;
  }

  try {
    const res = await fetch(`/api/events/${eventId}/customization`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        look: { ...setup.look, logoUrl },
        words: setup.words,
        categories: setup.categories,
        details: setup.details,
        questions: setup.questions,
        matching: setup.matching,
      }),
    });
    const json = (await res.json()) as Envelope<{
      primary: string;
      primaryAdjusted: boolean;
    }>;
    if (!json.success || !json.data)
      return { ok: false, message: json.message ?? copy.save.failed };

    return {
      ok: true,
      setup: {
        ...setup,
        look: { ...setup.look, logoUrl, primary: json.data.primary },
      },
      notice: json.data.primaryAdjusted ? copy.save.contrast_adjusted : null,
    };
  } catch {
    return { ok: false, message: copy.save.failed };
  }
}
