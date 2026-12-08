/**
 * Which emails an organizer wants (the account page's Notifications section).
 *
 * Stored as one JSON object on the organizer's profile. Anything missing or
 * malformed reads as the default, so a new email type never needs a data
 * migration and a bad value can never turn off every email by accident.
 */

import { z } from "zod";

export const NOTIFICATION_KEYS = [
  "onboarding",
  "accepted",
  "suggestions",
  "weekly",
] as const;

export type NotificationKey = (typeof NOTIFICATION_KEYS)[number];
export type NotificationPrefs = Record<NotificationKey, boolean>;

/** The client's design: the first three on, the weekly summary off. */
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  onboarding: true,
  accepted: true,
  suggestions: true,
  weekly: false,
};

/** What the form sends: every flag, and nothing else. */
export const notificationPrefsSchema = z
  .object({
    onboarding: z.boolean(),
    accepted: z.boolean(),
    suggestions: z.boolean(),
    weekly: z.boolean(),
  })
  .strict();

/** Read the stored value, falling back to the default for each flag. */
export function readNotificationPrefs(stored: unknown): NotificationPrefs {
  const source =
    stored && typeof stored === "object" && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : {};
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS };
  for (const key of NOTIFICATION_KEYS) {
    if (typeof source[key] === "boolean") prefs[key] = source[key];
  }
  return prefs;
}

/** All four off. What the one-click unsubscribe link applies. */
export const ALL_OFF: NotificationPrefs = {
  onboarding: false,
  accepted: false,
  suggestions: false,
  weekly: false,
};
