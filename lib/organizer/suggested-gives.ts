/**
 * Suggested Gives: up to three example offers an organizer writes for an event
 * (SRS FR-CAT-5). Attendees see them as ideas while they write their first
 * Give. They can use one, edit it, or ignore it.
 *
 * Existing events hold their list in `events.suggested_gives`, written when
 * the categories were different. `suggestedGivesFromEvent` reads that list
 * as it is now so nothing an organizer already wrote is lost.
 */

import type { CategoryKey } from "@/lib/onboarding/types";
import { CATEGORY_ORDER } from "@/lib/onboarding/types";

export interface SuggestedGive {
  text: string;
  category: CategoryKey;
}

export const MAX_SUGGESTED_GIVES = 3;
export const SUGGESTED_GIVE_MAX_LENGTH = 140;
export const SUGGESTED_GIVE_MIN_LENGTH = 3;

/** The older, shorter list of Give categories, and where each one lives now. */
const LEGACY_CATEGORY: Record<string, CategoryKey> = {
  mentorship: "mentor",
  career: "job",
  introductions: "intro",
  collaboration: "collab",
  actions: "help",
  travel: "help",
  other: "advice",
};

function categoryKey(value: string): CategoryKey {
  if ((CATEGORY_ORDER as string[]).includes(value)) return value as CategoryKey;
  return LEGACY_CATEGORY[value] ?? "help";
}

/**
 * The stored list, as the editor and the attendee flow use it. Entries
 * without text are dropped, text is trimmed and cut to the limit, and the list
 * never holds more than the maximum.
 */
export function suggestedGivesFromEvent(
  stored: ReadonlyArray<{ description?: unknown; category?: unknown }> | null,
): SuggestedGive[] {
  if (!Array.isArray(stored)) return [];
  const out: SuggestedGive[] = [];
  for (const row of stored) {
    if (typeof row?.description !== "string") continue;
    const text = row.description.trim().slice(0, SUGGESTED_GIVE_MAX_LENGTH);
    if (text.length < SUGGESTED_GIVE_MIN_LENGTH) continue;
    out.push({
      text,
      category: categoryKey(
        typeof row.category === "string" ? row.category : "",
      ),
    });
    if (out.length === MAX_SUGGESTED_GIVES) break;
  }
  return out;
}

/** The shape `events.suggested_gives` keeps. */
export function suggestedGivesForEvent(
  gives: ReadonlyArray<{ text: string; category: string }>,
): Array<{ description: string; category: string }> {
  return gives.map((g) => ({ description: g.text, category: g.category }));
}
