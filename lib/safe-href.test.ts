import { describe, expect, it } from "vitest";

import { safeHref } from "./safe-href";

describe("safeHref", () => {
  it("passes http and https links", () => {
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("http://example.com")).toBe("http://example.com/");
  });

  it("adds https to a bare domain", () => {
    expect(safeHref("example.com/me")).toBe("https://example.com/me");
  });

  it("rejects script and other schemes", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,hi")).toBeNull();
    expect(safeHref("mailto:a@b.co")).toBeNull();
  });

  it("returns null for empty input", () => {
    expect(safeHref("  ")).toBeNull();
    expect(safeHref(null)).toBeNull();
  });
});
