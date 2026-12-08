/**
 * What the onboarding endpoint accepts when an attendee finishes.
 *
 * The form is built by our own screens, but the endpoint can be called
 * directly, so every limit lives here. The sentence of each Dream and Give is
 * what matching reads; `details` is only what it was built from, kept so the
 * attendee can see and edit it later, and is never used to match.
 */

import { z } from "zod";

import { CATEGORY_ORDER } from "./types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

/** Most entries one person can bring or write for one side. */
export const MAX_ENTRIES_PER_SIDE = 10;

export const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  occupation: optionalText(120),
  personalLink: optionalText(300),
  oneLiner: optionalText(160),
  phone: optionalText(40),
  existingPhotoUrl: optionalText(2048),
  linkedin: optionalText(200),
  /** Stored with its leading @. */
  instagram: optionalText(60),
  city: optionalText(100),
  /** ISO 3166-1 alpha-2, so matching can group on it. */
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/)
    .nullish()
    .transform((value) => value ?? null),
});

/** What an entry was built from. Free-form on purpose, but bounded. */
export const entryDetailsSchema = z
  .object({
    templateId: z.string().trim().max(80).optional(),
    templateVersion: z.union([z.string().max(20), z.number()]).optional(),
    subTemplate: z.string().trim().max(60).nullish(),
    slots: z.record(z.string().max(60), z.string().max(200)).optional(),
    doneWhen: z.string().trim().max(300).nullish(),
    byWhen: z.string().trim().max(40).nullish(),
    proof: z.string().trim().max(300).nullish(),
    capacity: z.string().trim().max(200).nullish(),
    enteredAsCustom: z.boolean().optional(),
    classifierConfidence: z.number().min(0).max(1).nullish(),
  })
  .strict();

export type EntryDetails = z.infer<typeof entryDetailsSchema>;

/**
 * One of the platform's own keys, or nothing. A value from an older build is
 * stored as uncategorised rather than stopping someone from finishing.
 */
const categoryKey = z
  .string()
  .trim()
  .max(60)
  .nullish()
  .transform((value) =>
    value && (CATEGORY_ORDER as string[]).includes(value) ? value : null,
  );

export const entrySchema = z.object({
  description: z.string().trim().min(3).max(600),
  category: categoryKey,
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
  details: entryDetailsSchema.default({}),
});

export type CompleteEntry = z.infer<typeof entrySchema>;

const entries = z.array(entrySchema).min(1).max(MAX_ENTRIES_PER_SIDE);

export const completeSchema = z.object({
  profile: profileSchema,
  dreams: entries,
  gives: entries,
});

export type CompleteInput = z.infer<typeof completeSchema>;

/**
 * Parses the three JSON fields of the form. The first problem found is
 * returned as a sentence the attendee can act on.
 */
export function parseComplete(fields: {
  profile: unknown;
  dreams: unknown;
  gives: unknown;
}): { ok: true; data: CompleteInput } | { ok: false; message: string } {
  const parsed = completeSchema.safeParse(fields);
  if (parsed.success) return { ok: true, data: parsed.data };
  const path = parsed.error.issues[0]?.path[0];
  if (path === "dreams")
    return { ok: false, message: "Add at least one dream to finish." };
  if (path === "gives")
    return { ok: false, message: "Add at least one give to finish." };
  return { ok: false, message: "Check your details and try again." };
}
