/**
 * What an organizer may save on their profile (SRS FR-PRO-1 and FR-PRO-2).
 *
 * One schema parses the request body and states the limits, so the form, the
 * route and the database check agree. Optional fields arrive as empty strings
 * from a cleared input and are stored as null.
 */

import { z } from "zod";

import { safeHref } from "@/lib/safe-href";

export const PROFILE_LIMITS = {
  name: 80,
  hostName: 80,
  bio: 300,
  contactEmail: 254,
  contactPhone: 30,
  link: 200,
} as const;

/** Digits plus the punctuation people type in a phone number. */
const PHONE = /^\+?[0-9 ()./-]{5,30}$/;

/**
 * Empty or whitespace becomes null, so a cleared field clears the value. A
 * field left out of the request is left alone.
 */
const optional = <T extends z.ZodTypeAny>(inner: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    inner.nullable().optional(),
  );

/**
 * A profile photo is one this app stored for that organizer. Anything else
 * would let a profile point attendees at an arbitrary address.
 */
export function profilePhotoPrefix(userId: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/cover-images/profiles/${userId}/`;
}

export function profileUpdateSchema(userId: string) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Enter your name.")
        .max(
          PROFILE_LIMITS.name,
          `Use ${PROFILE_LIMITS.name} characters or fewer.`,
        ),
      hostName: optional(z.string().trim().max(PROFILE_LIMITS.hostName)),
      bio: optional(z.string().trim().max(PROFILE_LIMITS.bio)),
      contactEmail: optional(
        z
          .string()
          .trim()
          .max(PROFILE_LIMITS.contactEmail)
          .email("Enter a valid email address."),
      ),
      contactPhone: optional(
        z
          .string()
          .trim()
          .max(PROFILE_LIMITS.contactPhone)
          .regex(PHONE, "Enter a valid phone number."),
      ),
      personalLink: optional(
        z
          .string()
          .trim()
          .max(PROFILE_LIMITS.link)
          .refine((v) => safeHref(v) !== null, "Enter a valid web address.")
          .transform((v) => safeHref(v) as string),
      ),
      photoUrl: optional(
        z
          .string()
          .max(500)
          .refine(
            (v) => v.startsWith(profilePhotoPrefix(userId)),
            "That photo was not uploaded here.",
          ),
      ),
    })
    .strict();
}

export type ProfileUpdate = z.infer<ReturnType<typeof profileUpdateSchema>>;

/** The password change form: the current password and the new one. */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(1).max(200),
  })
  .strict();
