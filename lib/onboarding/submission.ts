/**
 * Turns what the attendee built on screen into what the finish endpoint takes.
 *
 * The sentence is what matching reads; everything it was built from goes in
 * `details`. Fields the organizer hid or switched off are never sent, even if
 * something was typed into them before the setting changed, so what is stored
 * always matches what the attendee was asked.
 */

import type { OnboardingConfig } from "./event-config";
import { linkHref, normalizeHandle, validatePersonalLink } from "./link";
import { renderSentence, TEMPLATE_VERSION } from "./templates";
import type { DraftEntry, Side, TemplateDef } from "./types";

export interface SubmittedEntry {
  description: string;
  category: string | null;
  tags: string[];
  details: Record<string, unknown>;
}

export interface SubmittedProfile {
  fullName: string;
  phone: string | null;
  personalLink: string | null;
  linkedin: string | null;
  instagram: string | null;
  city: string | null;
  country: string | null;
}

interface IdentityInput {
  firstName: string;
  lastName: string;
  phoneInput: string;
  personalLink: string;
  linkedin: string;
  instagram: string;
  city: string;
  country: string;
}

const MAX_TAG = 40;
const MAX_TAGS = 10;

/** One Dream or Give, with the template it was written against. */
export function serializeEntry(
  side: Side,
  entry: DraftEntry,
  template: TemplateDef,
): SubmittedEntry {
  const description =
    entry.freeText?.trim() || renderSentence(template, entry.slots);
  const slots = Object.fromEntries(
    Object.entries(entry.slots).map(([key, value]) => [key, value.trim()]),
  );
  return {
    description: description.trim(),
    category: entry.category,
    tags: entry.domainTags
      .map((tag) => tag.trim().slice(0, MAX_TAG))
      .filter(Boolean)
      .slice(0, MAX_TAGS),
    details: {
      templateId: entry.templateId ?? template.id,
      templateVersion: String(TEMPLATE_VERSION),
      subTemplate: entry.subTemplate,
      slots,
      doneWhen: side === "dream" ? entry.doneWhen.trim() || null : null,
      byWhen: side === "dream" ? entry.byWhen : null,
      proof: side === "give" ? (entry.slots.proof?.trim() ?? null) : null,
      capacity: side === "give" ? (entry.slots.how_much?.trim() ?? null) : null,
      enteredAsCustom: entry.enteredAsCustom,
      classifierConfidence: entry.classifierConfidence,
    },
  };
}

/** The profile, with only the fields this event asked for. */
export function buildProfile(
  identity: IdentityInput,
  config: Pick<OnboardingConfig, "phone" | "personalLink" | "optional">,
  phoneE164: string | null,
): SubmittedProfile {
  const link = validatePersonalLink(identity.personalLink);
  const instagram = normalizeHandle(identity.instagram);
  return {
    fullName: `${identity.firstName} ${identity.lastName}`.trim(),
    phone: config.phone === "hidden" ? null : phoneE164,
    personalLink:
      config.personalLink === "hidden" ? null : (link.value ?? null),
    linkedin: config.optional.linkedin ? linkHref(identity.linkedin) : null,
    instagram: config.optional.instagram && instagram ? `@${instagram}` : null,
    city: config.optional.country ? identity.city.trim() || null : null,
    country: config.optional.country ? identity.country || null : null,
  };
}
