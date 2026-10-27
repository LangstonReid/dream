import { describe, expect, it } from "vitest";

import { escapeLikePattern } from "./sql-like";

describe("escapeLikePattern", () => {
  it("escapes the characters a like pattern treats as wildcards", () => {
    expect(escapeLikePattern("john_doe@x.com")).toBe("john\\_doe@x.com");
    expect(escapeLikePattern("50%@x.com")).toBe("50\\%@x.com");
  });

  it("escapes the escape character itself", () => {
    expect(escapeLikePattern("a\\b")).toBe("a\\\\b");
  });

  it("leaves an ordinary address alone", () => {
    expect(escapeLikePattern("jane@example.com")).toBe("jane@example.com");
  });
});
