/**
 * The event setup model, and the defaults behind every field.
 *
 * One module, imported by both the organizer's editor and the attendee app, so
 * the preview and the real portal can never disagree about what a blank field
 * means. Every string is nullable: null means "use ours", which is why an
 * organizer can always get back to the shipped copy by clearing a box.
 */

import { MAX_MATCHES_PER_PERSON } from "@/lib/ai-matching/match-limits";
import { TEMPLATE_CONFIG } from "@/lib/onboarding/templates";
import type { CategoryKey } from "@/lib/onboarding/types";
import type { SuggestedGive } from "./suggested-gives";
import { ORGANIZER_CATEGORIES } from "./vocabulary";

export const SETUP_VERSION = 3;

// ─── Shape ─────────────────────────────────────────────────────────────────────

export type EventType =
  | "dinner"
  | "mixer"
  | "cohort"
  | "conference"
  | "retreat"
  | "other";

export type FieldMode = "required" | "optional" | "hidden";
export type CelebrationStyle = "full" | "quiet" | "none";
export type ThemeChoice = "light" | "dark" | "system";
export type RolePreset = "dream" | "offering" | "connector" | "custom";
export type Strictness = "relaxed" | "balanced" | "strict";
export type DestinationKind = "dashboard" | "event" | "calendar" | "none";

export interface SetupDetails {
  name: string;
  subname: string | null;
  timezone: string;
  type: EventType;
  isVirtual: boolean;
  location: string | null;
  capacity: number | null;
  description: string | null;
  hostName: string | null;
  slug: string;
  replyLink: string | null;
  /** Reserved. English only until the onboarding strings are externalized. */
  locale: "en";
}

/**
 * The details that have no column on the event. The rest (name, description,
 * host name, location, capacity) are saved to the event itself.
 */
export type DetailsExtras = Pick<
  SetupDetails,
  "subname" | "type" | "isVirtual" | "timezone" | "replyLink"
>;

export interface SetupLook {
  primary: string;
  secondary: string;
  logoUrl: string | null;
  typefacePair: string;
  theme: ThemeChoice;
  celebration: CelebrationStyle;
}

export interface SetupWords {
  welcome: {
    headline: {
      before: string | null;
      emphasis: string | null;
      after: string | null;
      italic: boolean;
    };
    ledeOne: string | null;
    ledeTwo: string | null;
    cta: string | null;
    footerLeft: string | null;
  };
  roles: { preset: RolePreset; maker: string | null; catcher: string | null };
  completion: {
    headline: string | null;
    body: string | null;
    cta: string | null;
    destination: { kind: DestinationKind; url: string | null };
  };
}

export interface SetupQuestions {
  dreamsRequested: number;
  givesRequested: number;
  /** Up to three example offers shown while an attendee writes Give 1. */
  suggestedGives: SuggestedGive[];
  fields: { phone: FieldMode; personalLink: FieldMode };
  phoneRegions: string[];
  optionalBlock: { linkedin: boolean; country: boolean; instagram: boolean };
  steps: { warmup: boolean; socialProof: boolean };
  /** Reserved for the Tier 2 field builder. */
  customFields: never[];
}

export interface ShowingCategory {
  key: CategoryKey;
  labelOverride: string | null;
  meaningOverride: string | null;
}

export interface SetupCategories {
  /** The Dream chips, in the order attendees see them. */
  showing: ShowingCategory[];
  /** The Give chips. Same keys and structure as the Dream side, kept apart so each can differ. */
  giveShowing: ShowingCategory[];
  freeWrite: { enabled: boolean; placeholder: string | null };
}

export interface SetupMatching {
  strictness: Strictness;
  maxPerAttendee: number;
  autoNotify: boolean;
  allowDecline: boolean;
}

export interface EventSetup {
  version: number;
  details: SetupDetails;
  look: SetupLook;
  words: SetupWords;
  questions: SetupQuestions;
  categories: SetupCategories;
  matching: SetupMatching;
}

export type SetupSection = keyof Omit<EventSetup, "version">;

// ─── Curated choices ───────────────────────────────────────────────────────────

/**
 * Typeface pairs.
 *
 * Taken as they are from the client's design (the setup editor in mockdream).
 * Nothing here was invented by us: the five pairs and their labels are the
 * client's list, and the two named faces are the ones the app already loads.
 * The stacks reference the font tokens set in `app/layout.tsx`
 * (`--font-antic-didone`, `--font-open-sans`) instead of naming a font, so a
 * change to the loaded fonts reaches every pair. A curated list, never a free
 * upload: the display face and the body face have to sit together.
 *
 * Which pair is the brand default is an open question for the client, because
 * CLAUDE.md names a different one (Bodoni Moda and Instrument Sans).
 */
export const TYPEFACE_PAIRS = [
  {
    id: "brand-default",
    label: "Antic Didone and Open Sans",
    display: "var(--font-antic-didone), Georgia, serif",
    body: "var(--font-open-sans), system-ui, sans-serif",
  },
  {
    id: "serif-classic",
    label: "Georgia and Open Sans",
    display: "Georgia, 'Times New Roman', serif",
    body: "var(--font-open-sans), system-ui, sans-serif",
  },
  {
    id: "modern-sans",
    label: "Open Sans throughout",
    display: "var(--font-open-sans), system-ui, sans-serif",
    body: "var(--font-open-sans), system-ui, sans-serif",
  },
  {
    id: "editorial",
    label: "Antic Didone and Georgia",
    display: "var(--font-antic-didone), Georgia, serif",
    body: "Georgia, 'Times New Roman', serif",
  },
  {
    id: "system",
    label: "System faces",
    display: "system-ui, -apple-system, sans-serif",
    body: "system-ui, -apple-system, sans-serif",
  },
] as const;

/** The pair an event chose, or the first when the saved id is unknown. */
export function typefaceFor(id: string): (typeof TYPEFACE_PAIRS)[number] {
  return TYPEFACE_PAIRS.find((pair) => pair.id === id) ?? TYPEFACE_PAIRS[0];
}

/** The noun each event type uses for its people. */
export const TYPE_NOUN: Record<EventType, string> = {
  dinner: "guests",
  mixer: "guests",
  cohort: "members",
  conference: "attendees",
  retreat: "attendees",
  other: "attendees",
};

export const EVENT_TYPES: Array<{ value: EventType; label: string }> = [
  { value: "dinner", label: "Dinner" },
  { value: "mixer", label: "Mixer" },
  { value: "cohort", label: "Cohort" },
  { value: "conference", label: "Conference" },
  { value: "retreat", label: "Retreat" },
  { value: "other", label: "Other" },
];

export const ROLE_PRESETS: Record<
  Exclude<RolePreset, "custom">,
  { maker: string; catcher: string; label: string }
> = {
  dream: {
    maker: "Dream maker",
    catcher: "Dream catcher",
    label: "Dream maker / Dream catcher",
  },
  offering: {
    maker: "Offering",
    catcher: "Asking",
    label: "Offering / Asking",
  },
  connector: {
    maker: "Connector",
    catcher: "Seeker",
    label: "Connector / Seeker",
  },
};

/**
 * Score a suggestion must clear at each level (FR-MAT-6): strictest 75 and
 * above, middle 60, loosest 50. Publishing sets the event's surfacing
 * threshold from this, in publish_event_customization. Keep the two in step;
 * strictness.test.ts checks them.
 */
export const STRICTNESS_SCORE: Record<Strictness, number> = {
  relaxed: 50,
  balanced: 60,
  strict: 75,
};

// ─── Defaults ──────────────────────────────────────────────────────────────────

/** The shipped copy. Shown as placeholder wherever a field is left blank. */
export const COPY_DEFAULTS = {
  welcome: {
    before: "You're",
    emphasis: "invited",
    after: ".",
    ledeOne:
      "is sharing what they're after this year, and what they can offer someone else.",
    ledeTwo:
      "Tell us your biggest dreams, and we'll find the guests who can help.",
    cta: "Join",
    footerLeft: "Made for the {noun} of {Event}.",
  },
  completion: {
    headline: "You are in, {first name}!",
    body: "Your dreams are safe and searching for a {maker}. You will hear from us when there is someone worth meeting, nothing for you to do until then.",
    // "See my room" replaced "Go to my dashboard" with attendee accounts:
    // the button now always opens the Dream handoff, then Home.
    cta: "See my room",
  },
  freeWritePlaceholder: "e.g. I want to finally get my film made this year",
} as const;

/** The eight categories a new event starts with. */
const DEFAULT_SHOWING: CategoryKey[] = [
  "customers",
  "cofounder",
  "hiring",
  "mentor",
  "learning",
  "intro",
  "help",
  "life",
];

const defaultShowing = (): ShowingCategory[] =>
  DEFAULT_SHOWING.map((key) => ({
    key,
    labelOverride: null,
    meaningOverride: null,
  }));

/** Which list of the categories slice holds each side's chips. */
export const SHOWING_FIELD = {
  dream: "showing",
  give: "giveShowing",
} as const;

export function defaultSetup(seed: {
  name: string;
  slug: string;
  primary?: string | null;
  logoUrl?: string | null;
  replyLink?: string | null;
  location?: string | null;
  capacity?: number | null;
  description?: string | null;
  hostName?: string | null;
  type?: EventType;
  suggestedGives?: SuggestedGive[];
}): EventSetup {
  return {
    version: SETUP_VERSION,
    details: {
      name: seed.name,
      subname: null,
      timezone: "America/New_York",
      type: seed.type ?? "dinner",
      isVirtual: false,
      location: seed.location ?? null,
      capacity: seed.capacity ?? null,
      description: seed.description ?? null,
      hostName: seed.hostName ?? null,
      slug: seed.slug,
      replyLink: seed.replyLink ?? null,
      locale: "en",
    },
    look: {
      primary: (seed.primary ?? "#363c83").toLowerCase(),
      secondary: "#0a8072",
      logoUrl: seed.logoUrl ?? null,
      typefacePair: "brand-default",
      theme: "light",
      celebration: "full",
    },
    words: {
      welcome: {
        headline: { before: null, emphasis: null, after: null, italic: true },
        ledeOne: null,
        ledeTwo: null,
        cta: null,
        footerLeft: null,
      },
      roles: { preset: "dream", maker: null, catcher: null },
      completion: {
        headline: null,
        body: null,
        cta: null,
        destination: { kind: "dashboard", url: null },
      },
    },
    questions: {
      dreamsRequested: 3,
      givesRequested: 3,
      suggestedGives: seed.suggestedGives ?? [],
      fields: { phone: "optional", personalLink: "optional" },
      phoneRegions: ["US", "CA", "GB"],
      optionalBlock: { linkedin: true, country: true, instagram: true },
      steps: { warmup: true, socialProof: true },
      customFields: [],
    },
    categories: {
      showing: defaultShowing(),
      giveShowing: defaultShowing(),
      freeWrite: { enabled: true, placeholder: null },
    },
    matching: {
      strictness: "strict",
      maxPerAttendee: MAX_MATCHES_PER_PERSON,
      autoNotify: true,
      allowDecline: true,
    },
  };
}

// ─── Resolution ────────────────────────────────────────────────────────────────

/** A blank override is the same as no override. */
const pick = (value: string | null | undefined, fallback: string): string =>
  value?.trim() ? value : fallback;

export interface ResolvedRoles {
  maker: string;
  catcher: string;
  /** Lowercase, for use inside a sentence. */
  makerLower: string;
  catcherLower: string;
}

export function resolveRoles(words: SetupWords): ResolvedRoles {
  const preset = words.roles.preset;
  const base =
    preset === "custom"
      ? {
          maker: pick(words.roles.maker, ROLE_PRESETS.dream.maker),
          catcher: pick(words.roles.catcher, ROLE_PRESETS.dream.catcher),
        }
      : ROLE_PRESETS[preset];
  return {
    maker: base.maker,
    catcher: base.catcher,
    makerLower: base.maker.toLowerCase(),
    catcherLower: base.catcher.toLowerCase(),
  };
}

/**
 * Fills `{Event}`, `{Host}`, `{noun}`, `{first name}` and the role tokens.
 *
 * Unknown tokens are left in place rather than blanked, so a typo shows up in
 * the preview as itself instead of silently disappearing.
 */
export function fillTokens(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z ]+)\}/g, (whole, key: string) =>
    key in values ? values[key] : whole,
  );
}

export const TOKEN_NAMES = [
  "Event",
  "Host",
  "noun",
  "first name",
  "maker",
  "catcher",
];

/** Every token a given field is allowed to use. */
export function unknownTokens(template: string): string[] {
  const found = [...template.matchAll(/\{([a-zA-Z ]+)\}/g)].map((m) => m[1]);
  return found.filter((name) => !TOKEN_NAMES.includes(name));
}

export function tokenValues(
  setup: EventSetup,
  firstName = "there",
): Record<string, string> {
  const roles = resolveRoles(setup.words);
  return {
    Event: setup.details.name,
    Host: setup.details.hostName ?? setup.details.name,
    noun: TYPE_NOUN[setup.details.type],
    "first name": firstName,
    maker: roles.makerLower,
    catcher: roles.catcherLower,
  };
}

// ─── Time estimate ─────────────────────────────────────────────────────────────

/**
 * Minutes, as a pure function of what is being asked.
 *
 * Written down rather than typed by the organizer, because a promise of four
 * minutes that turns into nine is the fastest way to lose someone mid-flow.
 */
export function timeEstimate(questions: SetupQuestions): number {
  let seconds = 30; // welcome and finish
  seconds += 60; // identity
  if (questions.steps.warmup) seconds += 40;
  seconds += questions.dreamsRequested * 40;
  seconds += questions.givesRequested * 35;
  if (questions.steps.socialProof) seconds += 15;
  seconds += 35; // review
  return Math.max(1, Math.round(seconds / 60));
}

/** The steps an attendee will actually walk, in order. */
export function activeSteps(
  questions: SetupQuestions,
): Array<{ id: string; label: string }> {
  const steps = [
    { id: "welcome", label: "Welcome" },
    { id: "details", label: "Details" },
  ];
  if (questions.steps.warmup) steps.push({ id: "warmup", label: "Warm-up" });
  steps.push({ id: "dreams", label: "Dreams" });
  if (questions.givesRequested > 0) steps.push({ id: "gives", label: "Gives" });
  if (questions.steps.socialProof)
    steps.push({ id: "social", label: "Who's here" });
  steps.push({ id: "review", label: "Review" });
  steps.push({ id: "done", label: "Done" });
  return steps;
}

// ─── Completeness ──────────────────────────────────────────────────────────────

/**
 * What a section is still missing, in the organizer's words.
 *
 * An amber dot with no explanation sends people opening every card to find
 * out which one it meant, so the tile says it outright.
 */
export function sectionTodo(
  section: SetupSection,
  setup: EventSetup,
): string | null {
  switch (section) {
    case "details": {
      const missing = [
        !setup.details.name && "a name",
        !setup.details.isVirtual && !setup.details.location && "a location",
      ].filter(Boolean) as string[];
      return missing.length ? `Add ${missing.join(" and ")}` : null;
    }
    case "look":
      return setup.look.logoUrl ? null : "Add your logo";

    default:
      return null;
  }
}

/** Which sections count as finished, for the Overview tiles. */
export function sectionComplete(
  section: SetupSection,
  setup: EventSetup,
): boolean {
  switch (section) {
    case "details":
      return Boolean(
        setup.details.name &&
          setup.details.type &&
          (setup.details.isVirtual || setup.details.location),
      );
    case "look":
      return Boolean(setup.look.primary && setup.look.logoUrl);
    // Words, Questions, Categories and Matching all ship usable defaults.
    default:
      return true;
  }
}

/** The categories an organizer may still add, in canonical order. */
export const availableCategories = (showing: ShowingCategory[]) =>
  ORGANIZER_CATEGORIES.filter(
    (option) => !showing.some((s) => s.key === option.value),
  );

export const MIN_SHOWING = 4;
export const MAX_SHOWING = 11;

/**
 * The words an attendee sees on the chip.
 *
 * The organizer's list used the canonical category name while the preview
 * rendered the attendee chip, so "Customers" and "Find customers" sat side by
 * side with nothing saying they were the same thing.
 */
export function attendeeChipLabel(
  key: string,
  side: "dream" | "give",
  override?: string | null,
): string {
  if (override?.trim()) return override;
  const category = TEMPLATE_CONFIG.categories.find((c) => c.key === key);
  if (!category) return key;
  return side === "dream" ? category.dreamChip : category.giveChip;
}
