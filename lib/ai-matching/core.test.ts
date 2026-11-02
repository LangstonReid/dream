import { describe, expect, test } from "vitest";

import {
  AI_MATCH_CALIBRATION,
  type CandidateRankingInput,
  rankCandidates,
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
