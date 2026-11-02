import { describe, expect, it } from "vitest";

import { validateIdentity } from "./identity";

const filled = {
  firstName: "Maya",
  lastName: "Okafor",
  email: "maya@example.com",
  phoneInput: "",
  phoneCountry: "US" as const,
  personalLink: "",
};

describe("validateIdentity", () => {
  it("needs only a name and email when phone and link are optional", () => {
    expect(
      validateIdentity(filled, { phone: "optional", personalLink: "optional" }),
    ).toEqual({});
  });

  it("never checks a hidden field, even one with nonsense in it", () => {
    expect(
      validateIdentity(
        { ...filled, phoneInput: "12", personalLink: "not a link" },
        { phone: "hidden", personalLink: "hidden" },
      ),
    ).toEqual({});
  });

  it("requires a required phone and a required link", () => {
    const errors = validateIdentity(filled, {
      phone: "required",
      personalLink: "required",
    });
    expect(Object.keys(errors).sort()).toEqual(["personalLink", "phone"]);
  });

  it("checks an optional field only once something is typed", () => {
    const modes = { phone: "optional", personalLink: "optional" } as const;
    expect(
      validateIdentity({ ...filled, phoneInput: "12" }, modes).phone,
    ).toBeDefined();
    expect(
      validateIdentity({ ...filled, personalLink: "nonsense" }, modes)
        .personalLink,
    ).toBeDefined();
    expect(
      validateIdentity(
        {
          ...filled,
          phoneInput: "(415) 555-2671",
          personalLink: "linkedin.com/in/maya",
        },
        modes,
      ),
    ).toEqual({});
  });

  it("always requires both names and a valid email", () => {
    const errors = validateIdentity(
      { ...filled, firstName: " ", lastName: "", email: "maya@" },
      { phone: "hidden", personalLink: "hidden" },
    );
    expect(Object.keys(errors).sort()).toEqual([
      "email",
      "firstName",
      "lastName",
    ]);
  });

  it("says an empty email is missing, not malformed", () => {
    const errors = validateIdentity(
      { ...filled, email: "" },
      { phone: "hidden", personalLink: "hidden" },
    );
    expect(errors.email).toBe("Enter your email.");
  });
});
