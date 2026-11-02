import { describe, expect, it } from "vitest";

import {
  ALL_OFF,
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_KEYS,
  notificationPrefsSchema,
  readNotificationPrefs,
} from "./notification-prefs";

describe("readNotificationPrefs", () => {
  it("uses the design's defaults when nothing is stored", () => {
    expect(readNotificationPrefs(null)).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(readNotificationPrefs({})).toEqual({
      onboarding: true,
      accepted: true,
      suggestions: true,
      weekly: false,
    });
  });

  it("keeps the flags that are stored and defaults the rest", () => {
    expect(readNotificationPrefs({ accepted: false, weekly: true })).toEqual({
      onboarding: true,
      accepted: false,
      suggestions: true,
      weekly: true,
    });
  });

  it("ignores values that are not true or false, and unknown keys", () => {
    expect(
      readNotificationPrefs({ onboarding: "no", surprise: false, weekly: 1 }),
    ).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(readNotificationPrefs([true, false])).toEqual(
      DEFAULT_NOTIFICATION_PREFS,
    );
  });
});

describe("notificationPrefsSchema", () => {
  it("needs every flag, as a boolean", () => {
    expect(
      notificationPrefsSchema.safeParse(DEFAULT_NOTIFICATION_PREFS).success,
    ).toBe(true);
    expect(
      notificationPrefsSchema.safeParse({ onboarding: true }).success,
    ).toBe(false);
    expect(
      notificationPrefsSchema.safeParse({
        ...DEFAULT_NOTIFICATION_PREFS,
        weekly: "yes",
      }).success,
    ).toBe(false);
  });

  it("refuses keys it does not know", () => {
    expect(
      notificationPrefsSchema.safeParse({
        ...DEFAULT_NOTIFICATION_PREFS,
        role: "admin",
      }).success,
    ).toBe(false);
  });
});

describe("ALL_OFF", () => {
  it("turns every email off", () => {
    expect(NOTIFICATION_KEYS.every((key) => ALL_OFF[key] === false)).toBe(true);
  });
});
