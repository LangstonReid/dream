/**
 * The organizer dashboard's shared vocabulary.
 *
 * Role labels, event status labels and score tiers live here so every
 * dashboard surface spells them the same way. Status is read from the stored
 * value alone: events do not open, go live or end on a date, so nothing here
 * looks at one.
 */

import { eventClosed } from "@/lib/copy/event-closed";
import { TEMPLATE_CONFIG } from "@/lib/onboarding/templates";
import type { CategoryKey } from "@/lib/onboarding/types";
import type { EventStatus } from "@/types/entities";

// ─── Roles ─────────────────────────────────────────────────────────────────────

/**
 * A match runs one way. The maker offers the give, the catcher holds the
 * dream. Two words on both surfaces so organizer and attendee never drift.
 */
export type MatchRole = "maker" | "catcher";

/** Title case: pills, column headers, card titles. */
export const roleLabel = (role: MatchRole): string =>
  role === "maker" ? "Dream Maker" : "Dream Catcher";

/** Teal for the maker, royal purple for the catcher. Shared with attendee UI. */
export const roleTextClass = (role: MatchRole): string =>
  role === "maker" ? "text-role-maker-fg" : "text-role-catcher-fg";

export const roleDotClass = (role: MatchRole): string =>
  role === "maker" ? "bg-role-maker-fg" : "bg-role-catcher-fg";

// ─── Event status ──────────────────────────────────────────────────────────────

/** What an organizer sees. `active` is shown as "Open". */
export type EventStatusView = "draft" | "open" | "archived";

export const EVENT_STATUS_VIEWS: EventStatusView[] = [
  "open",
  "draft",
  "archived",
];

export function resolveStatus(stored: EventStatus): EventStatusView {
  if (stored === "archived") return "archived";
  return stored === "active" ? "open" : "draft";
}

export const STATUS_META: Record<
  EventStatusView,
  { label: string; hint: string; className: string }
> = {
  draft: {
    label: "Draft",
    hint: "Not visible to attendees yet.",
    className: "bg-surface-3 text-muted-foreground border-border",
  },
  open: {
    label: "Open",
    hint: "Attendees can join and matching runs.",
    className: "bg-primary text-primary-foreground border-transparent",
  },
  archived: {
    label: eventClosed.status.label,
    hint: eventClosed.status.hint,
    className: "bg-surface-2 text-text-faint border-border",
  },
};

// ─── Attendee status ───────────────────────────────────────────────────────────

/**
 * One definition for the Attendees filters, the table pill and the drawer.
 * Stored data only separates people who finished onboarding from people who
 * have not, so those are the two states.
 */
export type AttendeeStatus = "invited" | "complete";

export const ATTENDEE_STATUS_META: Record<
  AttendeeStatus,
  { label: string; className: string }
> = {
  invited: {
    label: "Invited",
    className: "bg-surface-3 text-muted-foreground",
  },
  complete: {
    label: "Profile complete",
    className: "bg-success-bg text-success-fg",
  },
};

export const attendeeStatus = (attendee: {
  onboardingCompleted: boolean;
}): AttendeeStatus => (attendee.onboardingCompleted ? "complete" : "invited");

// ─── Score tiers ───────────────────────────────────────────────────────────────

export type ScoreTier = "excellent" | "strong" | "fair" | "weak";

/** One function so pills, bars and filters always agree. */
export function scoreTier(score: number): ScoreTier {
  if (score >= 90) return "excellent";
  if (score >= 80) return "strong";
  if (score >= 70) return "fair";
  return "weak";
}

export const TIER_ORDER: ScoreTier[] = ["excellent", "strong", "fair", "weak"];

export const TIER_META: Record<
  ScoreTier,
  { label: string; pillClass: string; barVar: string; range: string }
> = {
  excellent: {
    label: "Excellent",
    pillClass: "bg-success-bg text-success-fg border-success-bd",
    barVar: "var(--success-fg)",
    range: "90 to 100",
  },
  strong: {
    label: "Strong",
    pillClass: "bg-primary-tint text-primary border-primary-tint-bd",
    barVar: "var(--primary)",
    range: "80 to 89",
  },
  fair: {
    label: "Fair",
    pillClass: "bg-warning-bg text-warning-fg border-warning-bd",
    barVar: "var(--warning-fg)",
    range: "70 to 79",
  },
  weak: {
    label: "Weak",
    pillClass: "bg-surface-3 text-muted-foreground border-border",
    barVar: "var(--text-faint)",
    range: "Below 70",
  },
};

// ─── Categories ────────────────────────────────────────────────────────────────

/**
 * The organizer-facing category list.
 *
 * The attendee chips deliberately collapse several keys into one label
 * ("Get guidance" covers mentor, feedback and advice), which is right on a
 * phone and wrong in a dropdown: it produced three identical options. These
 * labels name the key itself. `investors` is absent because it was retired;
 * entries stored against it still render, they just cannot be chosen.
 */
const ORGANIZER_LABELS: Partial<Record<CategoryKey, string>> = {
  customers: "Customers",
  cofounder: "Cofounder",
  hiring: "Hiring someone",
  job: "Looking for work",
  mentor: "Mentorship",
  feedback: "Feedback",
  learning: "Learning a skill",
  intro: "Introductions",
  advice: "Advice",
  help: "Getting something made",
  partners: "Partnerships",
  collab: "Collaboration",
  space_tools: "Space or gear",
  stage: "Audience or stage",
  life: "Life",
  impact: "Causes",
};

/** Retired from the flow. Never offered, still rendered if stored. */
export const RETIRED_CATEGORIES: CategoryKey[] = ["investors"];

export interface CategoryOption {
  value: CategoryKey;
  label: string;
}

export const ORGANIZER_CATEGORIES: CategoryOption[] = TEMPLATE_CONFIG.categories
  .filter((c) => !RETIRED_CATEGORIES.includes(c.key))
  .map((c) => ({
    value: c.key,
    label: ORGANIZER_LABELS[c.key] ?? c.dreamChip,
  }));

const LABEL_BY_KEY = new Map<string, string>(
  TEMPLATE_CONFIG.categories.map((c) => [
    c.key,
    ORGANIZER_LABELS[c.key] ?? c.dreamChip,
  ]),
);

/** Reads a stored category, including retired ones, for display only. */
export const categoryLabel = (key: string | null | undefined): string =>
  (key && LABEL_BY_KEY.get(key)) ?? "Uncategorised";
