/**
 * What an event's published setup means for the attendee's onboarding.
 *
 * The editor stores the organizer's choices as data (categories, counts, which
 * fields to ask for, which steps to show). This turns that data into the
 * decisions the flow makes, in one place and with no React, so the rules are
 * the same on every screen and can be tested on their own.
 */

import {
  type FieldMode,
  type SetupCategories,
  type SetupQuestions,
  SHOWING_FIELD,
  type ShowingCategory,
} from "@/lib/organizer/setup-defaults";
import type { SuggestedGive } from "@/lib/organizer/suggested-gives";
import { type ChipDef, chipsFor } from "./chip-tree";
import type { CategoryKey, Side } from "./types";

/** The steps an attendee can walk, in order. Which of them appear varies. */
export type FlowStep = "identity" | "dreams" | "gives" | "preview" | "review";

export interface OnboardingConfig {
  /** How many Dreams and Gives to ask for, one to three. */
  entries: Record<Side, number>;
  /** The chips each side shows, already filtered, ordered and relabelled. */
  chips: Record<Side, ChipDef[]>;
  freeWrite: { enabled: boolean; placeholder: string | null };
  /** Example offers the organizer wrote, shown above Give 1. Empty when none. */
  suggestedGives: SuggestedGive[];
  phone: FieldMode;
  personalLink: FieldMode;
  /** ISO region codes offered in the phone selector. Never empty. */
  phoneRegions: string[];
  optional: { linkedin: boolean; country: boolean; instagram: boolean };
  warmup: boolean;
  /** The "who is already in" step before the review. */
  preview: boolean;
  /** Steps, in order, as this event runs them. */
  steps: FlowStep[];
}

/** Every category an answer on this chip can store. */
function chipCategories(chip: ChipDef): CategoryKey[] {
  if (chip.fork) return chip.fork.answers.map((answer) => answer.category);
  return chip.category ? [chip.category] : [];
}

/**
 * The chips one side of an event shows.
 *
 * The chip tree is the design's; the organizer's list says which categories
 * the event is about. A chip stays when at least one category it can store is
 * on the list, a fork keeps only the answers that are, and the order is the
 * organizer's. A relabel or a meaning replaces the shipped wording only on a
 * chip that stands for a single category, because a forked chip covers several
 * and there is no one label to override.
 */
export function chipsForEvent(
  side: Side,
  showing: ShowingCategory[],
): ChipDef[] {
  const position = new Map(showing.map((entry, index) => [entry.key, index]));
  const byKey = new Map(showing.map((entry) => [entry.key, entry]));

  const kept: Array<{ chip: ChipDef; rank: number }> = [];
  for (const chip of chipsFor(side)) {
    const keys = chipCategories(chip).filter((key) => position.has(key));
    if (keys.length === 0) continue;

    let next: ChipDef = chip;
    if (chip.fork) {
      next = {
        ...chip,
        fork: {
          ...chip.fork,
          answers: chip.fork.answers.filter((answer) =>
            position.has(answer.category),
          ),
        },
      };
    } else if (chip.category) {
      const entry = byKey.get(chip.category);
      const label = entry?.labelOverride?.trim();
      const meaning = entry?.meaningOverride?.trim();
      next = {
        ...chip,
        ...(label ? { label } : {}),
        ...(meaning ? { meaning } : {}),
      };
    }
    kept.push({
      chip: next,
      rank: Math.min(...keys.map((key) => position.get(key) ?? 0)),
    });
  }
  return kept.sort((a, b) => a.rank - b.rank).map((row) => row.chip);
}

/** The steps this event runs, in order. */
export function flowSteps(questions: SetupQuestions): FlowStep[] {
  const steps: FlowStep[] = ["identity", "dreams", "gives"];
  if (questions.steps.socialProof) steps.push("preview");
  steps.push("review");
  return steps;
}

/**
 * The organizer's suggestions as attendees see them: blank rows and repeats
 * dropped, so each card is distinct and has a stable key.
 */
function usableSuggestedGives(questions: SetupQuestions): SuggestedGive[] {
  const seen = new Set<string>();
  const out: SuggestedGive[] = [];
  for (const give of questions.suggestedGives ?? []) {
    const text = give.text.trim();
    const key = `${give.category}:${text.toLowerCase()}`;
    if (text === "" || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...give, text });
  }
  return out;
}

export function buildOnboardingConfig(setup: {
  questions: SetupQuestions;
  categories: SetupCategories;
}): OnboardingConfig {
  const { questions, categories } = setup;
  return {
    entries: {
      dream: questions.dreamsRequested,
      give: questions.givesRequested,
    },
    chips: {
      dream: chipsForEvent("dream", categories[SHOWING_FIELD.dream]),
      give: chipsForEvent("give", categories[SHOWING_FIELD.give]),
    },
    freeWrite: categories.freeWrite,
    // A draft saved before the list existed has none, and an event that asks
    // for no Gives has nowhere to show them.
    suggestedGives:
      questions.givesRequested > 0 ? usableSuggestedGives(questions) : [],
    phone: questions.fields.phone,
    personalLink: questions.fields.personalLink,
    // An event that clears every region would leave no way to enter a number.
    phoneRegions:
      questions.phoneRegions.length > 0 ? questions.phoneRegions : ["US"],
    optional: questions.optionalBlock,
    warmup: questions.steps.warmup,
    preview: questions.steps.socialProof,
    steps: flowSteps(questions),
  };
}
