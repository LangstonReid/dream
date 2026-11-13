import { describe, expect, test } from "vitest";

import { groupCandidateUpdates } from "./candidate-updates";

describe("groupCandidateUpdates", () => {
  test("pairs that ended the same way share one update", () => {
    const groups = groupCandidateUpdates([
      { id: "a", state: "completed", error_message: null },
      { id: "b", state: "completed", error_message: null },
      { id: "c", state: "queued", error_message: "Model left this pair out" },
      { id: "d", state: "completed", error_message: null },
    ]);
    expect(groups).toEqual([
      {
        ids: ["a", "b", "d"],
        patch: { state: "completed", error_message: null },
      },
      {
        ids: ["c"],
        patch: { state: "queued", error_message: "Model left this pair out" },
      },
    ]);
  });

  test("a different attempts count is a different update", () => {
    const groups = groupCandidateUpdates([
      { id: "a", state: "queued", error_message: "x", attempts: 0 },
      { id: "b", state: "queued", error_message: "x", attempts: 1 },
      { id: "c", state: "queued", error_message: "x", attempts: 1 },
    ]);
    expect(groups.map((g) => g.ids)).toEqual([["a"], ["b", "c"]]);
    expect(groups[1]?.patch).toEqual({
      state: "queued",
      error_message: "x",
      attempts: 1,
    });
  });

  test("keeps attempts out of the update when none was given", () => {
    const [group] = groupCandidateUpdates([
      { id: "a", state: "completed", error_message: null },
    ]);
    expect(group?.patch).not.toHaveProperty("attempts");
  });

  test("returns nothing for no pairs", () => {
    expect(groupCandidateUpdates([])).toEqual([]);
  });
});
