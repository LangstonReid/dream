import { describe, expect, it } from "vitest";

import { completionTarget } from "./completion-target";

const base = {
  signedIn: true,
  next: "/home?from=evt",
  accountEmail: "maya@example.com",
};

describe("completionTarget", () => {
  it("sends a signed in attendee to Home by default", () => {
    expect(
      completionTarget({
        ...base,
        destination: { kind: "dashboard", url: null },
      }),
    ).toEqual({ href: "/home?from=evt", external: false });
  });

  it("falls back to Home when the server gave no usable path", () => {
    expect(
      completionTarget({
        ...base,
        next: "https://evil.example",
        destination: { kind: "dashboard", url: null },
      }),
    ).toEqual({ href: "/home", external: false });
  });

  it("goes to the organizer's link when it is a web link", () => {
    expect(
      completionTarget({
        ...base,
        destination: { kind: "event", url: "https://example.com/agenda" },
      }),
    ).toEqual({ href: "https://example.com/agenda", external: true });
  });

  it("never follows a link that is not https", () => {
    for (const url of [
      "javascript:alert(1)",
      "http://example.com",
      "not a url",
      null,
    ]) {
      expect(
        completionTarget({ ...base, destination: { kind: "calendar", url } }),
      ).toEqual({ href: "/home?from=evt", external: false });
    }
  });

  it("shows no button when the organizer chose none", () => {
    expect(
      completionTarget({ ...base, destination: { kind: "none", url: null } }),
    ).toBeNull();
  });

  it("makes someone who is not signed in prove their email first, whatever the organizer chose", () => {
    const target = completionTarget({
      signedIn: false,
      next: null,
      accountEmail: "maya+x@example.com",
      destination: { kind: "event", url: "https://example.com/agenda" },
    });
    expect(target).toEqual({
      href: "/sign-in/check-email?email=maya%2Bx%40example.com&variant=public_join",
      external: false,
    });
  });

  it("falls back to sign in when there is no address to name", () => {
    expect(
      completionTarget({
        signedIn: false,
        next: null,
        accountEmail: null,
        destination: { kind: "dashboard", url: null },
      }),
    ).toEqual({ href: "/sign-in", external: false });
  });
});
