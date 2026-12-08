/**
 * Attendee-facing copy for the invite welcome page.
 *
 * Every string lives here so it can be swapped without touching layout, and so
 * the pieces shared with the onboarding steps cannot drift. Versioned
 * alongside the templates: bump `STRINGS_VERSION` when wording changes.
 *
 * An organizer's overrides arrive as `words`; anything they leave blank falls
 * back to the shipped copy below, which is also what the setup editor shows as
 * placeholder text. One source, so the preview and the portal cannot disagree.
 *
 * House rule: no em dashes in any rendered string.
 */

import {
  COPY_DEFAULTS,
  fillTokens,
  type SetupWords,
} from "@/lib/organizer/setup-defaults";

export const STRINGS_VERSION = 2;

/**
 * The privacy promise. Shown on the welcome page and again on Step 1, which is
 * why it is a constant rather than two literals that would slowly diverge.
 * Deliberately not customizable: attendees rely on it reading the same at
 * every event.
 */
export const TRUST_LINE =
  "Nothing you enter is public. Your contact details are shared only after you and another guest both accept a match.";

/** Short form for the phone field's inline hint on Step 1. */
export const TRUST_LINE_SHORT =
  "Shared only after you and another guest both accept a match.";

export interface WelcomeStringInput {
  eventName: string;
  /** Organizer overrides. Omit for the shipped copy. */
  words?: SetupWords;
  /** Token values, so `{Event}` and `{Host}` resolve in custom copy. */
  tokens?: Record<string, string>;
  /** Minutes, computed from what the event actually asks. */
  minutes?: number;
}

const use = (value: string | null | undefined, fallback: string): string =>
  value?.trim() ? value : fallback;

export const welcomeStrings = ({
  eventName,
  words,
  tokens = {},
  minutes = 4,
}: WelcomeStringInput) => {
  const w = words?.welcome;
  // The live invite page passes no tokens, so `{noun}` needs a default or it
  // prints as a literal. "guests" is the word the rest of this page uses.
  const fill = (value: string) =>
    fillTokens(value, { Event: eventName, noun: "guests", ...tokens });

  return {
    barLabel: "Invitation",
    headlineLead: `${use(w?.headline.before, COPY_DEFAULTS.welcome.before)} `,
    headlineEmphasis: use(w?.headline.emphasis, COPY_DEFAULTS.welcome.emphasis),
    headlineTail: use(w?.headline.after, COPY_DEFAULTS.welcome.after),
    /** Whether the emphasis word renders in the display italic. */
    headlineItalic: w?.headline.italic ?? true,
    /**
     * Split around the event name so the name can be styled without any
     * component knowing what the event is called. Every lede variant that
     * mentions the event must split the same way.
     */
    ledeOneBefore: "Everyone at ",
    ledeOneEventName: eventName,
    ledeOneAfter: ` ${fill(use(w?.ledeOne, COPY_DEFAULTS.welcome.ledeOne))}`,
    ledeTwo: fill(use(w?.ledeTwo, COPY_DEFAULTS.welcome.ledeTwo)),
    cta: use(w?.cta, COPY_DEFAULTS.welcome.cta),
    ctaMeta: `About ${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
    trust: TRUST_LINE,
    footerLeft: fill(use(w?.footerLeft, COPY_DEFAULTS.welcome.footerLeft)),
    footerRight: "Questions? Reply to your invitation.",
    footerRightLead: "Questions? ",
    footerRightLink: "Reply to your invitation.",
    title: `${eventName} · Invitation`,
  };
};

export interface CompletionStringInput {
  firstName: string;
  words?: SetupWords;
  tokens?: Record<string, string>;
}

/**
 * The one line the organizer cannot edit or remove, under their completion
 * copy. It is the first time an attendee sees the word Dream, one screen
 * before the handoff, so the handoff is never a surprise.
 */
/** Where someone lives: optional, asked on the last step and in Account. */
export const LOCATION = {
  title: "Where you live",
  optional: "Optional",
  lede: "Your city and country help us introduce you to people nearby. Your organizer can see them. They are never public.",
  city: "City",
  cityPlaceholder: "e.g. Brooklyn",
  country: "Country",
  countryPlaceholder: "Start typing",
  suggestLabel: "Use",
  readBack: (place: string) => `Shown as ${place}`,
} as const;

/** Example offers the organizer wrote, shown above Give 1. */
export const HOST_GIVES = {
  label: (host: string | null): string =>
    host ? `Ideas from ${host}` : "Ideas from your host",
  lede: "Tap one to start with it. You can change every word.",
  use: "Use this",
  hide: "Hide",
  listLabel: "Offers your host suggested",
} as const;

export const COMPLETION_DREAM_LINE =
  "Everything you wrote is saved to your Dream account.";

/** The completion button when the address still needs proving (public join). */
export const COMPLETION_OPEN_HOME = "Open my Home";

/** The screen after Finish. Same override-or-default contract as above. */
export const completionStrings = ({
  firstName,
  words,
  tokens = {},
}: CompletionStringInput) => {
  const c = words?.completion;
  const fill = (value: string) =>
    fillTokens(value, { "first name": firstName, ...tokens });
  return {
    headline: fill(use(c?.headline, COPY_DEFAULTS.completion.headline)),
    body: fill(use(c?.body, COPY_DEFAULTS.completion.body)),
    cta: use(c?.cta, COPY_DEFAULTS.completion.cta),
  };
};

/**
 * The welcome page harp (`welcome.harp.*` in the brief). The 144 items and 17
 * category labels live beside their hues in `harp.ts`; these are the words
 * around them.
 *
 * The note line is load-bearing: the harp is an illustration, and the page
 * promises that what real guests share stays private. It ships at every width
 * the harp does.
 */
export const HARP_STRINGS = {
  legendDreams: "Dreams",
  legendGives: "Gives",
  count: (dreams: number, gives: number, strings: number) =>
    `${dreams} dreams · ${gives} gives · ${strings} strings`,
  hint: "Run your cursor through the strings.",
  hintTouch: "Drag through the strings.",
  note: "Illustration. Real guests and what they share stay private until you match.",
  tipDream: "Dream",
  tipGive: "Give",
  tipCategory: (n: number) => `${n} strings. Click to strum them.`,
  a11y: "An illustration of 144 dreams and gives arranged around a circle, each connected by a string to the categories it belongs to. Run a cursor through the strings to pluck them.",
} as const;
