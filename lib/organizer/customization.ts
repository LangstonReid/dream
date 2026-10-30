/**
 * The published customization as the app reads it, and how it is laid over the
 * defaults. Pure, so the editor and the attendee pages share one rule for what
 * a field the organizer never set looks like.
 */

import { clampMaxMatches } from "@/lib/ai-matching/match-limits";
import type { DetailsExtras, EventSetup } from "./setup-defaults";

export interface PublishedCustomization {
  look: Partial<EventSetup["look"]>;
  words: Partial<EventSetup["words"]>;
  /** Absent on rows published before questions were stored. */
  questions?: Partial<EventSetup["questions"]>;
  /** Absent on rows published before matching was stored. */
  matching?: Partial<EventSetup["matching"]>;
  /** Absent on rows published before details were stored. */
  details?: Partial<DetailsExtras>;
  /** Absent on rows published before categories were stored. */
  categories?: Partial<EventSetup["categories"]>;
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
    details: { ...base.details, ...published.details },
    questions: {
      ...base.questions,
      ...published.questions,
      fields: { ...base.questions.fields, ...published.questions?.fields },
      optionalBlock: {
        ...base.questions.optionalBlock,
        ...published.questions?.optionalBlock,
      },
      steps: { ...base.questions.steps, ...published.questions?.steps },
    },
    matching: {
      ...base.matching,
      ...published.matching,
      // Saved before the limit was 3 to 7: show it as the matcher will use it.
      maxPerAttendee: clampMaxMatches(
        published.matching?.maxPerAttendee ?? base.matching.maxPerAttendee,
      ),
    },
    look: { ...base.look, ...published.look },
    categories: {
      ...base.categories,
      ...published.categories,
      freeWrite: {
        ...base.categories.freeWrite,
        ...published.categories?.freeWrite,
      },
    },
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
