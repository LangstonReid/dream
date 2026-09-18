import assert from "node:assert/strict";
import { test } from "vitest";

import {
  type ManualMatchItem,
  type ManualMatchPairInput,
  validateManualMatchPairs,
} from "./manual-match-validation";

const dreams: ManualMatchItem[] = [
  { id: "dream-1", attendeeId: "attendee-a" },
  { id: "dream-2", attendeeId: "attendee-b" },
];

const gives: ManualMatchItem[] = [
  { id: "give-1", attendeeId: "attendee-c" },
  { id: "give-2", attendeeId: "attendee-a" },
];

function validate(
  pairs: ManualMatchPairInput[],
  existing: ManualMatchPairInput[] = [],
) {
  return validateManualMatchPairs({
    pairs,
    dreams,
    gives,
    existingPairs: existing,
  });
}

function errorCode(
  pairs: ManualMatchPairInput[],
  existing: ManualMatchPairInput[] = [],
) {
  const result = validate(pairs, existing);
  assert.equal(result.ok, false);
  return result.error.code;
}

test("manual match validation", () => {
  assert.equal(validate([]).ok, false, "empty batches are rejected");
  assert.equal(
    errorCode([{ dreamId: "dream-1", giveId: "give-2" }]),
    "self_match",
    "self matches are rejected",
  );
  assert.equal(
    errorCode([
      { dreamId: "dream-1", giveId: "give-1" },
      { dreamId: "dream-1", giveId: "give-1" },
    ]),
    "duplicate_input",
    "duplicate submitted pairs are rejected",
  );
  assert.equal(
    errorCode(
      [{ dreamId: "dream-1", giveId: "give-1" }],
      [{ dreamId: "dream-1", giveId: "give-1" }],
    ),
    "duplicate_existing",
    "existing active pairs are rejected",
  );
  assert.deepEqual(validate([{ dreamId: "dream-2", giveId: "give-1" }]), {
    ok: true,
  });
});
