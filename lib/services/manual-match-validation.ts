export interface ManualMatchPairInput {
  dreamId: string;
  giveId: string;
}

export interface ManualMatchItem {
  id: string;
  attendeeId: string;
}

export type ManualMatchValidationCode =
  | "empty"
  | "missing_dream"
  | "missing_give"
  | "self_match"
  | "duplicate_input"
  | "duplicate_existing";

export type ManualMatchValidationResult =
  | { ok: true }
  | {
      ok: false;
      error: {
        code: ManualMatchValidationCode;
        dreamId?: string;
        giveId?: string;
      };
    };

interface ValidateManualMatchPairsInput {
  pairs: ManualMatchPairInput[];
  dreams: ManualMatchItem[];
  gives: ManualMatchItem[];
  existingPairs: ManualMatchPairInput[];
}

function pairKey(pair: ManualMatchPairInput): string {
  return `${pair.dreamId}:${pair.giveId}`;
}

export function validateManualMatchPairs({
  pairs,
  dreams,
  gives,
  existingPairs,
}: ValidateManualMatchPairsInput): ManualMatchValidationResult {
  if (pairs.length === 0) {
    return { ok: false, error: { code: "empty" } };
  }

  const dreamMap = new Map(dreams.map((dream) => [dream.id, dream]));
  const giveMap = new Map(gives.map((give) => [give.id, give]));
  const seen = new Set<string>();
  const existing = new Set(existingPairs.map(pairKey));

  for (const pair of pairs) {
    const dream = dreamMap.get(pair.dreamId);
    if (!dream) {
      return {
        ok: false,
        error: {
          code: "missing_dream",
          dreamId: pair.dreamId,
          giveId: pair.giveId,
        },
      };
    }

    const give = giveMap.get(pair.giveId);
    if (!give) {
      return {
        ok: false,
        error: {
          code: "missing_give",
          dreamId: pair.dreamId,
          giveId: pair.giveId,
        },
      };
    }

    if (dream.attendeeId === give.attendeeId) {
      return {
        ok: false,
        error: {
          code: "self_match",
          dreamId: pair.dreamId,
          giveId: pair.giveId,
        },
      };
    }

    const key = pairKey(pair);
    if (seen.has(key)) {
      return {
        ok: false,
        error: {
          code: "duplicate_input",
          dreamId: pair.dreamId,
          giveId: pair.giveId,
        },
      };
    }
    seen.add(key);

    if (existing.has(key)) {
      return {
        ok: false,
        error: {
          code: "duplicate_existing",
          dreamId: pair.dreamId,
          giveId: pair.giveId,
        },
      };
    }
  }

  return { ok: true };
}
