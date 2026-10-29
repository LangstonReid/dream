/**
 * The chip tree: what an attendee actually taps.
 *
 * Eleven chips per side, all visible, no "More". Chips are wants and offers in
 * plain verbs, never taxonomy labels: each one must read correctly aloud after
 * "I want to..." (dreams) or "I can..." (gives).
 *
 * Where one chip covers more than one of the 17 keys, it opens a fork: a plain
 * question with two or three answers. Answers are answers, never category
 * names. The keys underneath are unchanged, so this is presentation only.
 */

import type { CategoryKey, Side } from "./types";

export interface ForkAnswer {
  /** Up to 6 words. An answer to the fork question, not a label. */
  label: string;
  category: CategoryKey;
  subTemplate?: string;
}

export interface ChipDef {
  /** Stable id, used by presets and analytics. Not shown. */
  id: string;
  label: string;
  /** Absent when the chip maps straight to one key. */
  fork?: { question: string; answers: ForkAnswer[] };
  category?: CategoryKey;
  /** Shown under the grid when a forkless chip is selected. */
  meaning?: string;
}

// ─── Dreams ────────────────────────────────────────────────────────────────────

const DREAM_CHIPS: ChipDef[] = [
  {
    id: "customers",
    label: "Find customers",
    category: "customers",
    meaning: "People who buy, pilot, or try what you make.",
  },
  {
    id: "cofounder",
    label: "Find a cofounder",
    category: "cofounder",
    meaning: "Someone to build it with you.",
  },
  {
    id: "work",
    label: "Work",
    fork: {
      question: "Which side?",
      answers: [
        { label: "I'm hiring", category: "hiring" },
        { label: "I want a job", category: "job" },
      ],
    },
  },
  {
    id: "guidance",
    label: "Get guidance",
    fork: {
      question: "What kind?",
      answers: [
        { label: "A quick answer to a question", category: "advice" },
        { label: "Someone ongoing, in my corner", category: "mentor" },
        {
          label: "An honest reaction to something I made",
          category: "feedback",
        },
      ],
    },
  },
  {
    id: "learn",
    label: "Learn something",
    fork: {
      question: "What kind?",
      answers: [
        { label: "A skill", category: "learning", subTemplate: "skill" },
        {
          label: "Into a program",
          category: "learning",
          subTemplate: "program",
        },
      ],
    },
  },
  {
    id: "intro",
    label: "Meet someone specific",
    category: "intro",
    meaning: "A specific person or company you want to reach.",
  },
  {
    id: "audience",
    label: "Get in front of people",
    fork: {
      question: "Who's the star?",
      answers: [
        { label: "Me: speak, guest, be featured", category: "stage" },
        { label: "My product: stores, press, partners", category: "partners" },
      ],
    },
  },
  {
    id: "made",
    label: "Get something made",
    fork: {
      question: "What's the deal?",
      answers: [
        { label: "Hire it out: pay, trade, equity", category: "help" },
        { label: "Create it together", category: "collab" },
      ],
    },
  },
  {
    id: "space",
    label: "Borrow space or gear",
    category: "space_tools",
    meaning: "A place, equipment, credits, or a vehicle.",
  },
  {
    id: "life",
    label: "Life",
    fork: {
      question: "Which part?",
      answers: [
        { label: "Moving", category: "life", subTemplate: "move" },
        { label: "Health", category: "life", subTemplate: "health" },
        { label: "Travel", category: "life", subTemplate: "travel" },
        { label: "Family", category: "life", subTemplate: "family" },
        { label: "A big goal", category: "life", subTemplate: "milestone" },
        { label: "My people", category: "life", subTemplate: "people" },
        { label: "A goal partner", category: "life", subTemplate: "partner" },
      ],
    },
  },
  {
    id: "cause",
    label: "My cause",
    category: "impact",
    meaning: "A cause, a nonprofit, a community effort.",
  },
];

// ─── Gives ─────────────────────────────────────────────────────────────────────

const GIVE_CHIPS: ChipDef[] = [
  {
    id: "customers",
    label: "Be a customer",
    category: "customers",
    meaning: "You can buy, pilot, or test what they make.",
  },
  {
    id: "cofounder",
    label: "Be a cofounder",
    category: "cofounder",
    meaning: "You'd build it with them.",
  },
  {
    id: "work",
    label: "Hire or refer",
    fork: {
      question: "Which?",
      answers: [
        { label: "I can hire", category: "job" },
        { label: "I can refer great people", category: "hiring" },
      ],
    },
  },
  {
    id: "guidance",
    label: "Share what I know",
    fork: {
      question: "What kind?",
      answers: [
        { label: "Give advice", category: "advice" },
        { label: "Mentor someone", category: "mentor" },
        { label: "Give honest feedback", category: "feedback" },
      ],
    },
  },
  {
    id: "learn",
    label: "Teach something",
    category: "learning",
    meaning: "A skill you can teach, or a program you got into.",
  },
  {
    id: "intro",
    label: "Make intros",
    category: "intro",
    meaning: "People you know and would connect.",
  },
  {
    id: "audience",
    label: "Share my audience",
    fork: {
      question: "Which?",
      answers: [
        { label: "My stage: podcast, event, newsletter", category: "stage" },
        { label: "My channel: store, company, platform", category: "partners" },
      ],
    },
  },
  {
    id: "made",
    label: "Make things",
    fork: {
      question: "Which?",
      answers: [
        { label: "For hire", category: "help" },
        { label: "As a collaborator", category: "collab" },
      ],
    },
  },
  {
    id: "space",
    label: "Lend space or gear",
    category: "space_tools",
    meaning: "A place, equipment, credits, or a vehicle.",
  },
  {
    id: "life",
    label: "Life",
    category: "life",
    meaning: "Moving, health, travel, family, your people.",
  },
  {
    id: "cause",
    label: "Give time or money",
    category: "impact",
    meaning: "Causes you would back.",
  },
];

export const chipsFor = (side: Side): ChipDef[] =>
  side === "dream" ? DREAM_CHIPS : GIVE_CHIPS;

// ─── Per-event presets ─────────────────────────────────────────────────────────

export interface Preset {
  key: string;
  label: string;
  /** Chip ids, in display order. Ids absent from the list keep default order after these. */
  chipOrder: string[];
  hiddenChips: string[];
  /** Unlocks each template's `jargonChips`. */
  jargonSet: boolean;
}

export const PRESETS: Record<string, Preset> = {
  accelerator: {
    key: "accelerator",
    label: "Accelerator",
    chipOrder: [],
    hiddenChips: [],
    jargonSet: true,
  },
  alumni: {
    key: "alumni",
    label: "Alumni network",
    chipOrder: ["guidance", "intro", "work", "life", "customers"],
    hiddenChips: [],
    jargonSet: false,
  },
  social: {
    key: "social",
    label: "Social / community",
    chipOrder: ["life", "guidance", "learn", "cause"],
    hiddenChips: [],
    jargonSet: false,
  },
};

export const DEFAULT_PRESET = "accelerator";

/** The chips an event shows, in its preset's order, minus anything hidden. */
export function presetChips(side: Side, presetKey = DEFAULT_PRESET): ChipDef[] {
  const preset = PRESETS[presetKey] ?? PRESETS[DEFAULT_PRESET];
  const all = chipsFor(side).filter((c) => !preset.hiddenChips.includes(c.id));
  if (preset.chipOrder.length === 0) return all;

  const ranked = new Map(preset.chipOrder.map((id, i) => [id, i]));
  return [...all].sort(
    (a, b) =>
      (ranked.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (ranked.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
}

/** Whether an event's preset unlocks the jargon vocabulary. */
export const presetAllowsJargon = (presetKey = DEFAULT_PRESET): boolean =>
  (PRESETS[presetKey] ?? PRESETS[DEFAULT_PRESET]).jargonSet;

/** The chip that owns a stored category, for confirm-screen labels. */
export function chipForCategory(
  side: Side,
  category: CategoryKey,
): ChipDef | undefined {
  return chipsFor(side).find(
    (c) =>
      c.category === category ||
      c.fork?.answers.some((a) => a.category === category),
  );
}
