import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

import {
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
} from "@/lib/ai-matching/match-limits";
import { defaultSetup, STRICTNESS_SCORE } from "./setup-defaults";

describe("strictness bands (FR-MAT-6)", () => {
  test("strictest shows 75 and above, middle 60, loosest 50", () => {
    expect(STRICTNESS_SCORE.strict).toBe(75);
    expect(STRICTNESS_SCORE.balanced).toBe(60);
    expect(STRICTNESS_SCORE.relaxed).toBe(50);
  });

  test("a new event starts on the strictest band", () => {
    const setup = defaultSetup({ name: "Momentum", slug: "momentum" });
    expect(setup.matching.strictness).toBe("strict");
    expect(STRICTNESS_SCORE[setup.matching.strictness]).toBe(75);
  });

  test("the publish function maps strictness to the same numbers", () => {
    // The mapping also lives in SQL so one Save is one transaction. If either
    // side changes, this fails until the other follows.
    const sql = readFileSync(
      join(
        process.cwd(),
        "supabase/migrations/20261030000006_max_matches_per_person.sql",
      ),
      "utf8",
    );
    for (const [level, score] of Object.entries(STRICTNESS_SCORE)) {
      expect(sql).toMatch(new RegExp(`WHEN '${level}'\\s+THEN ${score}\\b`));
    }
  });

  test("the publish function clamps the limit to the same 3 and 7", () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        "supabase/migrations/20261030000006_max_matches_per_person.sql",
      ),
      "utf8",
    );
    expect(sql).toContain(
      `LEAST(${MAX_MATCHES_PER_PERSON}, GREATEST(${MIN_MATCHES_PER_PERSON}`,
    );
    expect(sql).toContain(
      `BETWEEN ${MIN_MATCHES_PER_PERSON} AND ${MAX_MATCHES_PER_PERSON}`,
    );
  });
});
