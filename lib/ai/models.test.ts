import { describe, expect, it } from "vitest";

import { costCents, EMBEDDING_MODEL, SCORING_MODEL } from "./models";

describe("costCents", () => {
  it("prices embeddings by input tokens only", () => {
    // 1M tokens at $0.02 = 2 cents
    expect(costCents(EMBEDDING_MODEL, 1_000_000, 0)).toBeCloseTo(2);
  });

  it("prices scoring by input and output", () => {
    // 1M in at $0.40 + 1M out at $1.60 = $2.00 = 200 cents
    expect(costCents(SCORING_MODEL, 1_000_000, 1_000_000)).toBeCloseTo(200);
  });

  it("never under-counts an unknown model", () => {
    expect(costCents("mystery-model", 1_000_000, 0)).toBeCloseTo(
      costCents(SCORING_MODEL, 1_000_000, 0),
    );
  });
});
