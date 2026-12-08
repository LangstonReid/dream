/**
 * Flow-level types for onboarding.
 *
 * The entry shapes themselves live in `lib/onboarding/types.ts`. This file
 * only holds what the five-step flow needs around them.
 */

import type { CountryCode } from "libphonenumber-js";
import type { DraftEntry, Side } from "@/lib/onboarding/types";
import { emptyDraft as emptyEntryDraft } from "@/lib/onboarding/types";

/**
 * The flow asks for as many Dreams and Gives as the organizer set, one to
 * three. The target is up to three because a room matches better when people
 * say more than one thing. One is the floor because a sharp single dream
 * beats three vague ones, and the "Finish with what I have" link exists to
 * say so out loud.
 */
export const MIN_ENTRIES = 1;

export interface Identity {
  firstName: string;
  lastName: string;
  email: string;
  phoneInput: string;
  phoneCountry: CountryCode;
  personalLink: string;

  /*
    Optional profile details. Collected on the review step, never validated
    into a blocker: an attendee finishes onboarding with all of them empty.
  */
  linkedin: string;
  /** Where they live. Free text, trimmed. */
  city: string;
  /** ISO 3166-1 alpha-2, so the matcher can group on it. */
  country: string;
  /** Stored without the leading @. */
  instagram: string;
}

export interface OnboardingDraft {
  identity: Identity;
  dreams: DraftEntry[];
  gives: DraftEntry[];
}

/** A person surfaced on the match-preview step. */
export interface PreviewPerson {
  id: string;
  name: string;
  occupation: string | null;
  reason: string;
}

/**
 * A fresh entry, pre-set to the first category.
 *
 * Starting on a real category means the templated sentence is on screen from
 * the first moment. An attendee sees the whole shape of what is being asked
 * before touching anything, instead of a bare row of chips.
 */
const startingEntry = (side: Side): DraftEntry => emptyEntryDraft(side);

export const emptyDraft = (
  counts: Record<Side, number>,
  phoneCountry: CountryCode = "US",
): OnboardingDraft => ({
  identity: {
    firstName: "",
    lastName: "",
    email: "",
    phoneInput: "",
    phoneCountry,
    personalLink: "",
    linkedin: "",
    city: "",
    country: "",
    instagram: "",
  },
  dreams: Array.from({ length: counts.dream }, () => startingEntry("dream")),
  gives: Array.from({ length: counts.give }, () => startingEntry("give")),
});

/** Field-keyed validation errors for the identity step. */
export type Errors = Record<string, string>;
