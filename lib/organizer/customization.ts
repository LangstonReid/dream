/**
 * The published customization as the app reads it, and how it is laid over the
 * defaults. Pure, so the editor and the attendee pages share one rule for what
 * a field the organizer never set looks like.
 */

import type { EventSetup } from "./setup-defaults";

export interface PublishedCustomization {
  look: Partial<EventSetup["look"]>;
  words: Partial<EventSetup["words"]>;
  version: number;
  publishedAt: string;
}

/**
 * Lays a published customization over the defaults.
 *
 * Fields the organizer never set stay at the Dream default, so a row saved
 * before a field existed still renders in full.
 */
export function applyCustomization(
  base: EventSetup,
  published: PublishedCustomization | null,
): EventSetup {
  if (!published) return base;
  return {
    ...base,
    look: { ...base.look, ...published.look },
    words: {
      welcome: {
        ...base.words.welcome,
        ...published.words.welcome,
        headline: {
          ...base.words.welcome.headline,
          ...published.words.welcome?.headline,
        },
      },
      roles: { ...base.words.roles, ...published.words.roles },
      completion: {
        ...base.words.completion,
        ...published.words.completion,
        destination: {
          ...base.words.completion.destination,
          ...published.words.completion?.destination,
        },
      },
    },
  };
}
