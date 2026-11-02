import { describe, expect, it, vi } from "vitest";

// The keys are pure, but live next to the code that uses them.
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

import { dayKey, weekKey } from "./organizer-notifications";

describe("dayKey", () => {
  it("is the UTC day", () => {
    expect(dayKey(new Date("2026-11-04T23:59:59Z"))).toBe("2026-11-04");
    expect(dayKey(new Date("2026-11-05T00:00:00Z"))).toBe("2026-11-05");
  });
});

describe("weekKey", () => {
  it("is the same all week and changes on Monday", () => {
    // 2026-11-02 is a Monday, 2026-11-08 the Sunday after it.
    expect(weekKey(new Date("2026-11-02T00:00:00Z"))).toBe("2026-W45");
    expect(weekKey(new Date("2026-11-08T23:59:59Z"))).toBe("2026-W45");
    expect(weekKey(new Date("2026-11-09T00:00:00Z"))).toBe("2026-W46");
  });

  it("puts the first days of January in the right ISO year", () => {
    expect(weekKey(new Date("2026-01-01T12:00:00Z"))).toBe("2026-W01");
    expect(weekKey(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
    expect(weekKey(new Date("2024-12-30T12:00:00Z"))).toBe("2025-W01");
  });
});
