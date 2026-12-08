/**
 * Suggest-first gives.
 *
 * Asking someone to invent three offers cold is the hardest moment in the
 * flow. So before Give 1 we ask three plain questions, and we read their own
 * dreams: a person who is hiring can hire, a person raising knows other
 * founders, a person with a stage has slots. Each suggestion arrives as a real
 * template, pre-filled, with Use it or Not this one. Nothing auto-submits.
 */

import { resolveTemplate } from "./templates";
import type { CategoryKey, DraftEntry } from "./types";

export interface Inventory {
  /** What do you do? */
  work: string;
  /** What do people already ask you for? */
  askedFor: string;
  /** What do you have access to? */
  access: string;
}

export const emptyInventory = (): Inventory => ({
  work: "",
  askedFor: "",
  access: "",
});

export interface GiveSuggestion {
  category: CategoryKey;
  subTemplate: string | null;
  /** Pre-filled slot values, including proof taken from the inventory. */
  slots: Record<string, string>;
  /** Why this was offered, shown as a one-liner on the card. */
  because: string;
  source: "inventory" | "dream_derived";
}

/**
 * The give a dream implies about its author.
 *
 * Deliberately conservative: only shapes where owning the dream really does
 * mean owning the matching capability.
 */
const FROM_DREAM: Partial<
  Record<CategoryKey, { category: CategoryKey; because: string }>
> = {
  hiring: {
    category: "job",
    because: "You're hiring, so you can hire.",
  },
  stage: {
    category: "stage",
    because: "You want a stage, so you may know one.",
  },
  space_tools: {
    category: "space_tools",
    because: "You need space, so you may have some.",
  },
  learning: {
    category: "learning",
    because: "You're learning it, so you can teach what you already know.",
  },
};

/**
 * Fills a give template with whatever the inventory can honestly supply.
 *
 * Proof is the one slot the inventory really answers, but only where the
 * sentence frame takes a bare predicate about the person ("I've {proof}").
 * Templates that wrap proof in a relative clause ("people who {proof}") expect
 * a verb phrase, and pasting an inventory answer there produces nonsense like
 * "people who portfolio reviews", so those are left at their example.
 */
function seed(
  category: CategoryKey,
  inventory: Inventory,
): Record<string, string> {
  const template = resolveTemplate("give", category, null);
  const slots: Record<string, string> = {};
  const answer = inventory.askedFor.trim();
  if (!answer || !("proof" in template.slots)) return slots;

  const before = template.sentence.split("{proof}")[0] ?? "";
  const takesBarePredicate = /\b(I've|I have|I)\s+$/.test(before);
  if (takesBarePredicate) slots.proof = answer;

  return slots;
}

/**
 * Up to three candidate gives. Dream-derived first, since those are the ones
 * the attendee has already proved they know something about.
 */
export function suggestGives(
  dreams: DraftEntry[],
  inventory: Inventory,
): GiveSuggestion[] {
  const out: GiveSuggestion[] = [];
  const seen = new Set<string>();

  for (const dream of dreams) {
    if (!dream.category) continue;
    const rule = FROM_DREAM[dream.category];
    if (!rule || seen.has(rule.category)) continue;
    seen.add(rule.category);
    out.push({
      category: rule.category,
      subTemplate: null,
      slots: seed(rule.category, inventory),
      because: rule.because,
      source: "dream_derived",
    });
  }

  // The inventory's own answers, mapped to the offers they most obviously are.
  const inventoryHints: Array<[RegExp, CategoryKey, string]> = [
    [
      /audience|newsletter|podcast|followers|community/i,
      "stage",
      "You mentioned an audience.",
    ],
    [
      /space|studio|office|desk|venue|garage|room/i,
      "space_tools",
      "You mentioned a space.",
    ],
    [
      /budget|money|invest|fund/i,
      "intro",
      "You mentioned money, so you likely know who moves it.",
    ],
    [
      /people|network|know a lot|contacts/i,
      "intro",
      "You mentioned your people.",
    ],
  ];

  for (const [pattern, category, because] of inventoryHints) {
    if (out.length >= 3) break;
    if (seen.has(category)) continue;
    if (!pattern.test(inventory.access)) continue;
    seen.add(category);
    out.push({
      category,
      subTemplate: null,
      slots: seed(category, inventory),
      because,
      source: "inventory",
    });
  }

  // Anything they are already asked for is, by definition, something they give.
  if (out.length < 3 && inventory.askedFor.trim() && !seen.has("advice")) {
    out.push({
      category: "advice",
      subTemplate: null,
      slots: seed("advice", inventory),
      because: "People already ask you for this.",
      source: "inventory",
    });
  }

  return out.slice(0, 3);
}
