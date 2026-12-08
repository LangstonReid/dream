/**
 * Structured Dream and Give entries.
 *
 * Every entry is built from a versioned template (see `templates.ts`) rather
 * than typed free-form. A Dream is WHAT + WHO + DONE + WHEN. A Give is
 * WHAT + WHO + PROOF + HOW MUCH. The structure is what makes matching work:
 * see `lib/matching/score.ts`.
 */

export type Side = "dream" | "give";

/**
 * The 17 real categories. Display order is the order declared here and in
 * `CATEGORY_ORDER`. It is the same everywhere the categories appear.
 *
 * Dreams and Gives share these keys. That shared key is the category gate in
 * matching, so the two sides must never drift apart.
 */
export type CategoryKey =
  | "investors"
  | "customers"
  | "cofounder"
  | "hiring"
  | "job"
  | "mentor"
  | "feedback"
  | "learning"
  | "intro"
  | "advice"
  | "help"
  | "partners"
  | "collab"
  | "space_tools"
  | "stage"
  | "life"
  | "impact";

export const CATEGORY_ORDER: CategoryKey[] = [
  "investors",
  "customers",
  "cofounder",
  "hiring",
  "job",
  "mentor",
  "feedback",
  "learning",
  "intro",
  "advice",
  "help",
  "partners",
  "collab",
  "space_tools",
  "stage",
  "life",
  "impact",
];

/**
 * "Write your own" is not a real category. Entries made this way are
 * classified into one of the 17 and stored with `enteredAsCustom: true`.
 */
export const CUSTOM_KEY = "custom" as const;
export type PickerKey = CategoryKey | typeof CUSTOM_KEY;

export type ByWhen = "this_month" | "3_months" | "this_year" | "no_rush";

/**
 * Matching groups. The gate is the group, not the key: a Feedback dream can
 * meet an Advice give, but a Money dream never meets a Life give.
 */
export type MatchGroup =
  | "money"
  | "reach"
  | "people"
  | "knowhow"
  | "making"
  | "lifecomm";

export const GROUP_OF: Record<CategoryKey, MatchGroup> = {
  investors: "money",
  customers: "reach",
  partners: "reach",
  stage: "reach",
  cofounder: "people",
  hiring: "people",
  job: "people",
  intro: "people",
  mentor: "knowhow",
  advice: "knowhow",
  feedback: "knowhow",
  learning: "knowhow",
  help: "making",
  collab: "making",
  space_tools: "making",
  life: "lifecomm",
  impact: "lifecomm",
};

/** Shapes where a dream matches another dream rather than a give. */
export const MIRROR_TEMPLATES = [
  "cofounder",
  "collab",
  "life.partner",
  "life.people",
] as const;

/** Dream-to-dream matches that cross keys. */
export const BRIDGE_PAIRS: Array<[string, string]> = [
  ["hiring", "job"],
  ["investors.deploying", "investors"],
];

export const BY_WHEN_OPTIONS: { key: ByWhen; label: string }[] = [
  { key: "this_month", label: "This month" },
  { key: "3_months", label: "3 months" },
  { key: "this_year", label: "This year" },
  { key: "no_rush", label: "No rush" },
];

// ─── Templates ─────────────────────────────────────────────────────────────────

export type SlotType = "text" | "date" | "number" | "link";

export interface SlotDef {
  /** An example, never a label: "e.g. pitch deck", not "the thing". */
  hint: string;
  /** 3 to 5 quick-fill options. Lowercase. Tapping one fills the slot. */
  chips: string[];
  required: boolean;
  type?: SlotType;
  /**
   * Chips only available under a preset's `jargonSet`. Kept out of the default
   * vocabulary so a first-timer never meets a word they would not say aloud.
   */
  jargonChips?: string[];
}

export interface DoneWhenDef {
  /** Pre-filled on selection. Editable, but never allowed to be empty. */
  default: string;
  options: string[];
}

export interface TemplateDef {
  /** e.g. "dream.feedback", "dream.life.move", "give.custom" */
  id: string;
  /** Sentence with `{slot}` placeholders. */
  sentence: string;
  /**
   * The same sentence read back to the attendee on the confirm screen.
   * Authored, never derived: string surgery on the first person produces
   * sentences nobody would say.
   */
  secondPerson: string;
  slots: Record<string, SlotDef>;
  /** Dreams only. Inferred and confirmed on the confirm screen. */
  doneWhen?: DoneWhenDef;
  /**
   * Slots that must be typed. These are the questions only this person can
   * answer, so they never get chips. Every template designates at least one:
   * combined with the example block, no entry can ship saying nothing personal.
   */
  typedOnly: string[];
  /**
   * A fully worked instance of the template. Loaded as editable ghost text, so
   * the attendee edits a finished sentence instead of composing an empty one.
   */
  example: string;
  /** Slot values behind `example`, used to seed the ghost state. */
  exampleSlots: Record<string, string>;
}

export interface SubTemplateDef {
  key: string;
  label: string;
  dream: TemplateDef;
}

export interface CategoryDef {
  key: CategoryKey;
  order: number;
  /** First 8 render in the visible row; the rest sit under "More". */
  defaultRow: boolean;
  dreamChip: string;
  /** Verb-phrased: "Invest", "Be a customer", "Give feedback". */
  giveChip: string;
  /** Grey one-liner under the chip row once a chip is selected. */
  meaning: string;
  /**
   * `learning` and `life` only. When present, a second chip row appears and
   * the chosen sub-template supplies the Dream sentence. The Give side has a
   * single template regardless of sub-template.
   */
  subTemplates: SubTemplateDef[] | null;
  dream: TemplateDef;
  give: TemplateDef;
}

export interface TemplateConfig {
  templateVersion: number;
  byWhenOptions: typeof BY_WHEN_OPTIONS;
  categories: CategoryDef[];
  custom: { dream: TemplateDef; give: TemplateDef };
}

// ─── Stored entry ──────────────────────────────────────────────────────────────

export interface Entry {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  eventId: string;
  side: Side;
  position: 1 | 2 | 3;
  category: CategoryKey;
  /** "skill" | "program" | "move" | "health" | ... */
  subTemplate: string | null;
  templateId: string;
  templateVersion: number;
  slots: Record<string, string>;
  /** The full sentence, for display and for the matcher. */
  renderedText: string;
  /** Dreams only, required. */
  doneWhen: string | null;
  /** Dreams only, required. */
  byWhen: ByWhen | null;
  /** Gives only, required. Mirrors `slots.proof` for easy querying. */
  proof: string | null;
  /** Gives only, required. Mirrors `slots.how_much`. */
  capacity: string | null;
  domainTags: string[];
  enteredAsCustom: boolean;
  classifierConfidence: number | null;
  /** True for migrated entries still missing a required field. */
  needsCompletion: boolean;
  createdAt: string;
  updatedAt: string;
}

/** What the composer holds before an entry is saved. */
export interface DraftEntry {
  side: Side;
  category: CategoryKey | null;
  subTemplate: string | null;
  templateId: string | null;
  slots: Record<string, string>;
  doneWhen: string;
  byWhen: ByWhen | null;
  enteredAsCustom: boolean;
  domainTags: string[];
  classifierConfidence: number | null;
  /**
   * Custom entries only. The classifier proposes a category; the attendee
   * confirms or changes it with one tap before the step will advance.
   */
  categoryConfirmed: boolean;
  /**
   * Free-written entries only: the attendee's sentence, exactly as they wrote
   * it. This is what gets matched and displayed, in place of a rendered
   * template.
   */
  freeText: string | null;
}

export const emptyDraft = (side: Side): DraftEntry => ({
  side,
  category: null,
  subTemplate: null,
  templateId: null,
  slots: {},
  doneWhen: "",
  byWhen: null,
  enteredAsCustom: false,
  domainTags: [],
  classifierConfidence: null,
  categoryConfirmed: false,
  freeText: null,
});

// ─── Classifier ────────────────────────────────────────────────────────────────

export interface ClassificationResult {
  category: CategoryKey;
  subTemplate: string | null;
  confidence: number;
  slots: Record<string, string>;
  doneWhen: string | null;
  byWhen: ByWhen | null;
  domainTags: string[];
  missing: string[];
  /** Populated when confidence is low, so the UI can offer a choice. */
  runnerUp: CategoryKey | null;
}

/** Below this, show the top two categories and ask which is closer. */
export const LOW_CONFIDENCE = 0.6;

// ─── Slot limits ───────────────────────────────────────────────────────────────

export const SLOT_MAX_LENGTH = 60;
/** Past this, nudge toward brevity without blocking. */
export const SLOT_SOFT_LIMIT = 40;
