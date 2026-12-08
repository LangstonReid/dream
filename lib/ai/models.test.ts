import { describe, expect, it } from "vitest";

import { costCents, EMBEDDING_MODEL, SCORING_MODEL } from "./models";

describe("costCents", () => {
  it("prices embeddings by input tokens only", () => {
    // 1M tokens at $0.02 = 2 cents
    expect(costCents(EMBEDDING_MODEL, 1_000_000, 0)).toBeCloseTo(2);
  });

  it("prices scoring by input and output", () => {
    // 1M in at $1 + 1M out at $5 = $6 = 600 cents
    expect(costCents(SCORING_MODEL, 1_000_000, 1_000_000)).toBeCloseTo(600);
  });

  it("prices cached input at the cached rate", () => {
    // 1M in, 800k of it cached: 200k at $1 + 800k at $0.05 = $0.24
    expect(costCents(SCORING_MODEL, 1_000_000, 0, 800_000)).toBeCloseTo(24);
  });

  it("ignores a cached count larger than the input", () => {
    expect(costCents(SCORING_MODEL, 1_000, 0, 5_000)).toBeCloseTo(
      costCents(SCORING_MODEL, 1_000, 0, 1_000),
    );
  });

  it("never under-counts an unknown model", () => {
    expect(costCents("mystery-model", 1_000_000, 0)).toBeCloseTo(
      costCents(SCORING_MODEL, 1_000_000, 0),
    );
  });
});
