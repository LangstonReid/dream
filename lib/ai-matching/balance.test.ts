import { describe, expect, test } from "vitest";

import {
  type BalanceCandidate,
  balanceMatches,
  bandFor,
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
  nextBandFloor,
} from "./balance";

let seq = 0;
/** A pair where `giver`'s Give meets `dreamer`'s Dream. */
function pair(giver: string, dreamer: string, score: number): BalanceCandidate {
  seq += 1;
  return {
    id: `s${String(seq).padStart(4, "0")}`,
    giverId: giver,
    dreamerId: dreamer,
    score,
    createdAt: `2026-10-30T00:00:${String(seq % 60).padStart(2, "0")}Z`,
  };
}

const NONE = new Map<string, number>();

function run(
  candidates: BalanceCandidate[],
  options: {
    threshold?: number;
    existing?: Map<string, number>;
    ready?: string[];
    maxPerPerson?: number;
  } = {},
) {
  return balanceMatches({
    candidates,
    existingMatchCounts: options.existing ?? NONE,
    readyAttendeeIds: options.ready ?? [],
    threshold: options.threshold ?? 75,
    maxPerPerson: options.maxPerPerson,
  });
}

const shownIds = (result: ReturnType<typeof run>) =>
  result.suggestions.filter((s) => s.shown).map((s) => s.id);

describe("bands", () => {
  test("a score falls in the band the calibration names", () => {
    expect(bandFor(92)).toBe("excellent");
    expect(bandFor(75)).toBe("strong");
    expect(bandFor(74)).toBe("workable");
    expect(bandFor(60)).toBe("workable");
    expect(bandFor(59)).toBe("borderline");
    expect(bandFor(50)).toBe("borderline");
    expect(bandFor(49)).toBeNull();
  });

  test("the next band down: strictest pulls from 60, middle from 50, loosest has none", () => {
    expect(nextBandFloor(75)).toBe(60);
    expect(nextBandFloor(60)).toBe(50);
    expect(nextBandFloor(50)).toBeNull();
  });
});

describe("at most 7 matches per person", () => {
  test("a person with 10 strong pairs gets 7", () => {
    const hub = "hub";
    const pairs = Array.from({ length: 10 }, (_, i) =>
      pair(`g${i}`, hub, 90 - i),
    );
    const result = run(pairs);
    expect(shownIds(result)).toHaveLength(MAX_MATCHES_PER_PERSON);
    // The best seven stay.
    expect(shownIds(result)).toEqual(pairs.slice(0, 7).map((p) => p.id));
  });

  test("the cap holds for both people in a pair", () => {
    // Seven people each give to "a". "a" also gives to "b", who is already full.
    const pairs = [
      ...Array.from({ length: 7 }, (_, i) => pair(`g${i}`, "a", 80)),
      pair("a", "b", 99),
    ];
    const result = run(pairs, { existing: new Map([["b", 7]]) });
    expect(shownIds(result)).not.toContain(pairs[7]?.id);
  });

  test("matches a person already has count toward the 7", () => {
    const pairs = Array.from({ length: 5 }, (_, i) => pair(`g${i}`, "x", 85));
    const result = run(pairs, { existing: new Map([["x", 5]]) });
    expect(shownIds(result)).toHaveLength(2);
  });
});

describe("the organizer's limit per person", () => {
  const hub = (count: number) =>
    Array.from({ length: count }, (_, i) => pair(`g${i}`, "hub", 90 - i));

  test("a lower limit caps each person at that number", () => {
    const pairs = hub(6);
    const result = run(pairs, { maxPerPerson: 4 });
    expect(shownIds(result)).toEqual(pairs.slice(0, 4).map((p) => p.id));
  });

  test("with no limit given a person can have 7", () => {
    expect(shownIds(run(hub(9)))).toHaveLength(7);
  });

  test("a limit above 7 is held to 7", () => {
    expect(shownIds(run(hub(9), { maxPerPerson: 10 }))).toHaveLength(7);
  });

  test("a limit below 3 is raised to 3, so everyone can still reach 3", () => {
    expect(shownIds(run(hub(6), { maxPerPerson: 1 }))).toHaveLength(3);
  });

  test("the limit also stops a pulled-in pair from overfilling someone", () => {
    const full = Array.from({ length: 3 }, (_, i) => pair(`f${i}`, "full", 90));
    const low = pair("g1", "full", 70);
    const result = run([...full, low], { maxPerPerson: 3, ready: ["g1"] });
    expect(shownIds(result)).not.toContain(low.id);
  });
});

describe("mutual pairs rank first", () => {
  test("both directions are marked mutual", () => {
    const ab = pair("a", "b", 80);
    const ba = pair("b", "a", 78);
    const other = pair("c", "a", 95);
    const result = run([ab, ba, other]);
    const byId = new Map(result.suggestions.map((s) => [s.id, s]));
    expect(byId.get(ab.id)?.isMutual).toBe(true);
    expect(byId.get(ba.id)?.isMutual).toBe(true);
    expect(byId.get(other.id)?.isMutual).toBe(false);
  });

  test("a mutual pair beats a higher scoring one when only one place is left", () => {
    // "a" has 6 matches already, so room for one more.
    const mutualAB = pair("a", "b", 76);
    const mutualBA = pair("b", "a", 76);
    const higher = pair("c", "a", 99);
    const result = run([higher, mutualAB, mutualBA], {
      existing: new Map([["a", 5]]),
    });
    // Room for two more for "a": both halves of the mutual pair win over 99.
    expect(shownIds(result).sort()).toEqual([mutualAB.id, mutualBA.id].sort());
  });
});

describe("pulling pairs up to 3 from the next band down", () => {
  test("a person under 3 gets the best remaining pairs from the band below", () => {
    const strong = pair("g1", "p", 80);
    const low1 = pair("g2", "p", 62);
    const low2 = pair("g3", "p", 70);
    const low3 = pair("g4", "p", 65);
    // The givers already have 3 matches elsewhere, so only "p" is short.
    const full = new Map(["g1", "g2", "g3", "g4"].map((id) => [id, 3]));
    const result = run([strong, low1, low2, low3], { existing: full });
    const byId = new Map(result.suggestions.map((s) => [s.id, s]));
    expect(byId.get(strong.id)?.shown).toBe(true);
    expect(byId.get(strong.id)?.addedToReachMinimum).toBe(false);
    // Two more are needed. The best two of the three: 70 and 65.
    expect(byId.get(low2.id)?.addedToReachMinimum).toBe(true);
    expect(byId.get(low3.id)?.addedToReachMinimum).toBe(true);
    expect(byId.get(low1.id)?.shown).toBe(false);
    expect(result.needsManualMatch.map((n) => n.attendeeId)).not.toContain("p");
  });

  test("it never reaches two bands down", () => {
    const result = run([pair("g1", "p", 80), pair("g2", "p", 55)]);
    expect(shownIds(result)).toHaveLength(1);
  });

  test("a pair between two people who both have 3 is not pulled in", () => {
    const low = pair("p", "q", 65);
    const result = run([low], {
      existing: new Map([
        ["p", 3],
        ["q", 3],
      ]),
    });
    expect(shownIds(result)).not.toContain(low.id);
  });

  test("the other person in a pair can need it too", () => {
    // g2 has only this pair, so it is pulled in for g2 even though p is full.
    const low = pair("g2", "p", 65);
    const result = run([low], { existing: new Map([["p", 3]]) });
    expect(shownIds(result)).toContain(low.id);
  });

  test("pulling in never pushes the other person past 7", () => {
    const full = Array.from({ length: 7 }, (_, i) => pair(`f${i}`, "full", 90));
    const lowToFull = pair("g1", "full", 70);
    const result = run([...full, lowToFull], { ready: ["g1"] });
    expect(shownIds(result)).not.toContain(lowToFull.id);
  });

  test("the middle band pulls from 50 to 59", () => {
    const result = run([pair("g1", "p", 70), pair("g2", "p", 55)], {
      threshold: 60,
    });
    const pulled = result.suggestions.find((s) => s.addedToReachMinimum);
    expect(pulled?.band).toBe("borderline");
  });

  test("a pair pulled in for one person can bring the other up too", () => {
    const result = run([pair("a", "b", 65)], { ready: ["a", "b"] });
    expect(result.suggestions[0]?.addedToReachMinimum).toBe(true);
  });
});

describe("needs a manual match", () => {
  test("someone with no pairs at all is listed with 0", () => {
    const result = run([pair("a", "b", 90)], { ready: ["a", "b", "loner"] });
    const loner = result.needsManualMatch.find((n) => n.attendeeId === "loner");
    expect(loner?.matchCount).toBe(0);
  });

  test("everyone short of 3 after pulling is listed, with their count", () => {
    const result = run([pair("a", "b", 90)], { ready: ["a", "b"] });
    expect(result.needsManualMatch).toEqual([
      { attendeeId: "a", matchCount: 1 },
      { attendeeId: "b", matchCount: 1 },
    ]);
  });

  test("the loosest strictness has nothing to pull, so the short list stays", () => {
    const result = run([pair("a", "b", 55)], {
      threshold: 50,
      ready: ["a", "b"],
    });
    expect(result.suggestions.every((s) => !s.addedToReachMinimum)).toBe(true);
    expect(result.needsManualMatch).toHaveLength(2);
  });

  test("someone brought to exactly 3 is not listed", () => {
    const pairs = [pair("a", "p", 90), pair("b", "p", 85), pair("c", "p", 80)];
    const result = run(pairs, { ready: ["p"] });
    expect(result.needsManualMatch.map((n) => n.attendeeId)).not.toContain("p");
    expect(MIN_MATCHES_PER_PERSON).toBe(3);
  });
});

describe("repeatable", () => {
  test("the same input gives the same result", () => {
    const input = [
      pair("a", "b", 80),
      pair("b", "a", 70),
      pair("c", "a", 62),
      pair("d", "b", 66),
    ];
    expect(run(input, { ready: ["a", "b", "c", "d"] })).toEqual(
      run([...input].reverse(), { ready: ["d", "c", "b", "a"] }),
    );
  });
});
