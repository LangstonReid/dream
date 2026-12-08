import { describe, expect, it } from "vitest";

import { resolveHostName } from "./host-name";

describe("resolveHostName", () => {
  it("prefers the event's own host name", () => {
    expect(resolveHostName("Buildspace", "Maya", "Maya Okonkwo")).toBe(
      "Buildspace",
    );
  });

  it("falls back to the profile host name, then the profile name", () => {
    expect(resolveHostName(null, "Maya", "Maya Okonkwo")).toBe("Maya");
    expect(resolveHostName(null, null, "Maya Okonkwo")).toBe("Maya Okonkwo");
  });

  it("skips blank values, not only missing ones", () => {
    expect(resolveHostName("", "  ", "Maya Okonkwo")).toBe("Maya Okonkwo");
    expect(resolveHostName(undefined, "\n", null)).toBeNull();
  });

  it("trims what it returns", () => {
    expect(resolveHostName("  Buildspace  ")).toBe("Buildspace");
  });

  it("returns null when there is nothing, so the caller picks the last resort", () => {
    expect(resolveHostName()).toBeNull();
    expect(resolveHostName(null, undefined, "")).toBeNull();
  });
});
