import { describe, expect, test } from "vitest";

import {
  AI_MATCH_CALIBRATION,
  apiRefusal,
  type CandidateRankingInput,
  DROP_REASON,
  dropReason,
  MAX_SCORING_BATCH,
  parseConcurrency,
  rankCandidates,
  runHasFailed,
  type ScoredCandidateOutput,
  type ScoringCandidate,
  validateScoredPairs,
} from "./core";

function candidate(
  overrides: Partial<CandidateRankingInput> = {},
): CandidateRankingInput {
  return {
    dreamId: "d1",
    giveId: "g1",
    dreamAttendeeId: "a",
    giveAttendeeId: "b",
    cosineSimilarity: 0.5,
    dreamTags: [],
    giveTags: [],
    dreamCategory: null,
    giveCategory: null,
    ...overrides,
  } as CandidateRankingInput;
}

describe("rankCandidates", () => {
  test("drops self matches", () => {
    const ranked = rankCandidates([
      candidate({
        giveId: "self",
        giveAttendeeId: "a",
        cosineSimilarity: 0.99,
      }),
      candidate({ giveId: "other", cosineSimilarity: 0.1 }),
    ]);
    expect(ranked.map((c) => c.giveId)).toEqual(["other"]);
  });

  test("orders by blended score: similarity, tag overlap, same category", () => {
    const ranked = rankCandidates([
      candidate({ giveId: "plain", cosineSimilarity: 0.6 }),
      candidate({
        giveId: "tagged",
        cosineSimilarity: 0.6,
        dreamTags: ["Investors", "health"],
        giveTags: ["investors", "Health"],
      }),
      candidate({
        giveId: "category",
        cosineSimilarity: 0.6,
        dreamCategory: "Investors",
        giveCategory: "investors",
      }),
    ]);
    expect(ranked.map((c) => c.giveId)).toEqual([
      "tagged",
      "category",
      "plain",
    ]);
    expect(ranked[2].retrievalScore).toBeCloseTo(0.51, 5);
  });

  test("breaks ties deterministically by give id", () => {
    const ranked = rankCandidates([
      candidate({ giveId: "zeta" }),
      candidate({ giveId: "alpha" }),
    ]);
    expect(ranked.map((c) => c.giveId)).toEqual(["alpha", "zeta"]);
  });

  test("respects the limit", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      candidate({ giveId: `g${i}`, cosineSimilarity: i / 12 }),
    );
    expect(rankCandidates(many, 3)).toHaveLength(3);
    expect(rankCandidates(many)).toHaveLength(
      AI_MATCH_CALIBRATION.candidatesPerDream,
    );
  });
});

describe("validateScoredPairs", () => {
  const candidates = new Map<string, ScoringCandidate>([
    [
      "c1",
      {
        dreamId: "d1",
        giveId: "g1",
        dreamAttendeeId: "a",
        giveAttendeeId: "b",
        dreamTextHash: "h1",
        giveTextHash: "h2",
      },
    ],
    [
      "c2",
      {
        dreamId: "d1",
        giveId: "g2",
        dreamAttendeeId: "a",
        giveAttendeeId: "c",
        dreamTextHash: "h1",
        giveTextHash: "h3",
      },
    ],
    [
      "self",
      {
        dreamId: "d1",
        giveId: "g3",
        dreamAttendeeId: "a",
        giveAttendeeId: "a",
        dreamTextHash: "h1",
        giveTextHash: "h4",
      },
    ],
  ]);

  const good: ScoredCandidateOutput = {
    candidate_id: "c1",
    helpfulness_score: 82,
    triggering_lens: "direct_intent",
    one_line_explanation: "Both want the same kind of angel.",
  };

  test("accepts well-formed output and maps ids back to the pair", () => {
    const out = validateScoredPairs([good], candidates);
    expect(out).toEqual([
      {
        dream_id: "d1",
        give_id: "g1",
        helpfulness_score: 82,
        triggering_lens: "direct_intent",
        one_line_explanation: "Both want the same kind of angel.",
      },
    ]);
  });

  test("rejects unknown ids, duplicates, self matches, bad scores, bad lenses, bad text", () => {
    const out = validateScoredPairs(
      [
        { ...good, candidate_id: "ghost" },
        good,
        good,
        { ...good, candidate_id: "self" },
        { ...good, candidate_id: "c2", helpfulness_score: 101 },
        { ...good, candidate_id: "c2", helpfulness_score: 42.5 },
        // @ts-expect-error deliberately invalid lens
        { ...good, candidate_id: "c2", triggering_lens: "vibes" },
        { ...good, candidate_id: "c2", one_line_explanation: "   " },
        { ...good, candidate_id: "c2", one_line_explanation: "two\nlines" },
        { ...good, candidate_id: "c2", one_line_explanation: "x".repeat(161) },
      ],
      candidates,
    );
    expect(out).toHaveLength(1);
    expect(out[0].give_id).toBe("g1");
  });

  test("returns nothing when the batch spans more than one dream", () => {
    const mixed = new Map(candidates);
    mixed.set("c9", {
      dreamId: "d2",
      giveId: "g9",
      dreamAttendeeId: "z",
      giveAttendeeId: "b",
      dreamTextHash: "h9",
      giveTextHash: "h2",
    });
    expect(validateScoredPairs([good], mixed)).toEqual([]);
  });
});

describe("runHasFailed", () => {
  test("a few lost pairs do not fail the run", () => {
    expect(runHasFailed(6, 320)).toBe(false);
    expect(runHasFailed(0, 320)).toBe(false);
  });

  test("losing more than the allowed share fails it", () => {
    expect(runHasFailed(17, 320)).toBe(true);
    expect(runHasFailed(111, 320)).toBe(true);
  });

  test("an empty run is not a failure", () => {
    expect(runHasFailed(0, 0)).toBe(false);
  });
});

describe("dropReason", () => {
  test("names the first rule a pair broke", () => {
    expect(
      dropReason({ fresh: false, returned: true, passedChecks: true }),
    ).toBe(DROP_REASON.changed);
    expect(
      dropReason({ fresh: true, returned: false, passedChecks: false }),
    ).toBe(DROP_REASON.omitted);
    expect(
      dropReason({ fresh: true, returned: true, passedChecks: false }),
    ).toBe(DROP_REASON.invalid);
    expect(
      dropReason({ fresh: true, returned: true, passedChecks: true }),
    ).toBe(DROP_REASON.verification);
  });
});

describe("apiRefusal", () => {
  const headers = (retryAfter: string | null) => ({
    get: (name: string) => (name === "retry-after" ? retryAfter : null),
  });

  test("a refused key is recognised and does not wait", () => {
    expect(apiRefusal({ status: 401, headers: headers(null) })).toMatchObject({
      status: 401,
      retryAfterMs: 2000,
    });
    expect(apiRefusal({ status: 403 })).toMatchObject({ status: 403 });
  });

  const rateLimit = {
    status: 429,
    code: "rate_limit_exceeded",
    type: "tokens",
  };

  test("a real rate limit waits as long as OpenAI asked, up to ten seconds", () => {
    expect(apiRefusal({ ...rateLimit, headers: headers("3") })).toEqual({
      status: 429,
      retryAfterMs: 3000,
      fatal: false,
    });
    expect(
      apiRefusal({ ...rateLimit, headers: headers("60") })?.retryAfterMs,
    ).toBe(10_000);
    expect(apiRefusal(rateLimit)?.retryAfterMs).toBe(2000);
  });

  test("an account out of credit is a 429 that waiting cannot fix", () => {
    for (const quota of [
      { status: 429, code: "insufficient_quota", type: "insufficient_quota" },
      {
        status: 429,
        code: "credit_balance_exhausted",
        type: "insufficient_quota",
      },
      { status: 429 },
    ]) {
      expect(apiRefusal(quota)?.fatal).toBe(true);
    }
  });

  test("a refused key is fatal too", () => {
    expect(apiRefusal({ status: 401 })?.fatal).toBe(true);
    expect(apiRefusal({ status: 403 })?.fatal).toBe(true);
  });

  test("other failures are not refusals", () => {
    expect(apiRefusal({ status: 500 })).toBeNull();
    expect(apiRefusal(new Error("boom"))).toBeNull();
    expect(apiRefusal(null)).toBeNull();
  });
});

describe("parseConcurrency", () => {
  test("uses a whole number from 1 to 256", () => {
    expect(parseConcurrency("32")).toBe(32);
    expect(parseConcurrency("0")).toBe(1);
    expect(parseConcurrency("500")).toBe(256);
  });

  test("falls back to 16 when it is missing or not a number", () => {
    expect(parseConcurrency(undefined)).toBe(16);
    expect(parseConcurrency("")).toBe(16);
    expect(parseConcurrency("fast")).toBe(16);
  });
});

describe("scoring batch size", () => {
  test("one scoring call holds all of one Dream's candidates", () => {
    expect(AI_MATCH_CALIBRATION.scoringBatchSize).toBe(
      AI_MATCH_CALIBRATION.candidatesPerDream,
    );
  });

  test("the database lets a claim take a whole Dream", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(
      "supabase/migrations/20261116000001_scoring_batch_whole_dream.sql",
      "utf8",
    );
    const limits = [
      ...sql.matchAll(/LEAST\(GREATEST\(p_limit, 1\), (\d+)\)/g),
    ].map((m) => Number(m[1]));
    expect(limits).toEqual([MAX_SCORING_BATCH, MAX_SCORING_BATCH]);
    expect(AI_MATCH_CALIBRATION.scoringBatchSize).toBeLessThanOrEqual(
      MAX_SCORING_BATCH,
    );
  });
});
