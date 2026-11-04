import { describe, expect, test } from "vitest";

import { passwordRefused } from "@/lib/copy/password";
import { describePasswordRejection } from "./password";

describe("describePasswordRejection", () => {
  test("a leaked password says so", () => {
    const r = describePasswordRejection({
      code: "weak_password",
      reasons: ["pwned"],
    });
    expect(r).toEqual({
      status: 400,
      message: passwordRefused.leaked,
      unexpected: false,
    });
  });

  test("too short and missing characters each get their own message", () => {
    expect(
      describePasswordRejection({ code: "weak_password", reasons: ["length"] })
        .message,
    ).toBe(passwordRefused.short);
    expect(
      describePasswordRejection({
        code: "weak_password",
        reasons: ["characters"],
      }).message,
    ).toBe(passwordRefused.characters);
  });

  test("a weak password with no known reason still explains itself", () => {
    expect(describePasswordRejection({ code: "weak_password" }).message).toBe(
      passwordRefused.weak,
    );
  });

  test("the same password and a stale session are the person's to fix", () => {
    expect(describePasswordRejection({ code: "same_password" }).status).toBe(
      400,
    );
    const stale = describePasswordRejection({
      code: "reauthentication_needed",
    });
    expect(stale.status).toBe(403);
    expect(stale.unexpected).toBe(false);
  });

  test("anything else is a server problem and is logged", () => {
    const r = describePasswordRejection({ status: 500 });
    expect(r.status).toBe(500);
    expect(r.unexpected).toBe(true);
  });
});
