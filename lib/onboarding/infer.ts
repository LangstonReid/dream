/**
 * Inference for the fields the form stopped asking about.
 *
 * v2 asked every attendee "I'll know it happened when" and "By when" on every
 * dream. v3 takes both off the form and works them out here, then confirms
 * with one tap on the review screen. The matcher still gets both.
 */

import { resolveTemplate } from "./templates";
import type { ByWhen, DraftEntry } from "./types";

/** Words that put a dream in a bucket, most urgent first. */
const URGENCY: Array<[ByWhen, RegExp]> = [
  ["this_month", /\b(now|right away|next week|this month|urgent|today)\b/i],
  [
    "3_months",
    /\b(3 months|three months|this quarter|spring|summer|in the fall|september|october|january)\b/i,
  ],
  [
    "this_year",
    /\b(6 months|six months|this year|the end of the year|the new year|a year|next year)\b/i,
  ],
  ["no_rush", /\b(no rush|ongoing|whenever|someday)\b/i],
];

/**
 * The timeframe a dream implies, read off whatever the attendee actually
 * wrote. Falls back to the middle bucket rather than pretending to know.
 */
export function inferByWhen(entry: DraftEntry): ByWhen {
  const haystack = Object.values(entry.slots).join(" ");
  for (const [bucket, pattern] of URGENCY) {
    if (pattern.test(haystack)) return bucket;
  }
  return "3_months";
}

/**
 * The definition of done for a dream. The template's default is authored per
 * category and is nearly always right; the attendee can edit it in one tap.
 */
export function inferDoneWhen(entry: DraftEntry): string {
  if (entry.doneWhen.trim()) return entry.doneWhen;
  const template = resolveTemplate("dream", entry.category, entry.subTemplate);
  return template.doneWhen?.default ?? "one clear next step I can take";
}
