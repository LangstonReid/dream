/**
 * Every model name the app uses, in one place. Change a tier here, not at a
 * call site. Prices are USD per one million tokens and drive the per-event
 * spend counter in `events.ai_spend_cents`; update them when OpenAI does.
 */

export const EMBEDDING_MODEL = "text-embedding-3-small";

/**
 * Pairwise dream/give scoring and compatibility verification. Chosen over
 * gpt-5.4-mini because it caches the long instruction block shared by every
 * call (about 85% of each prompt, measured), which that model does not.
 */
export const SCORING_MODEL = "gpt-6.1-terra";

/** Scoring is judged from the two texts alone; hidden reasoning only adds cost and delay. */
export const SCORING_REASONING = "none" as const;

/** Short rewrites: email phrasing, intro drafts, tag suggestions, "why". */
export const PHRASING_MODEL = "gpt-6-luna";

/**
 * Wording calls are short and need no hidden reasoning, which would only add
 * cost and delay. This model also takes `max_completion_tokens`, not `max_tokens`.
 */
export const PHRASING_REASONING = "none" as const;

/** Free. Checks attendee-written text where it is saved. */
export const MODERATION_MODEL = "omni-moderation-latest";

interface Price {
  /** USD per 1M input tokens. */
  input: number;
  /** USD per 1M output tokens. */
  output: number;
  /**
   * USD per 1M input tokens served from OpenAI's prompt cache, which applies
   * by itself when a long prompt start repeats. Same as `input` when absent.
   */
  cachedInput?: number;
}

const PRICES: Record<string, Price> = {
  [EMBEDDING_MODEL]: { input: 0.02, output: 0 },
  [SCORING_MODEL]: { input: 1, output: 5, cachedInput: 0.05 },
  // Earlier scoring model, kept so runs and scores recorded under it still price correctly.
  "gpt-5.4-mini-2026-03-17": { input: 0.75, output: 4.5, cachedInput: 0.075 },
  [PHRASING_MODEL]: { input: 0.1, output: 0.5, cachedInput: 0.01 },
};

/**
 * Unknown models are billed at the scoring tier so spend is never under-counted.
 * `inputTokens` is OpenAI's `prompt_tokens`, which already includes the cached ones.
 */
export function costCents(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cachedTokens = 0,
): number {
  const price = PRICES[model] ?? PRICES[SCORING_MODEL];
  const cached = Math.min(Math.max(cachedTokens, 0), inputTokens);
  const usd =
    ((inputTokens - cached) / 1_000_000) * price.input +
    (cached / 1_000_000) * (price.cachedInput ?? price.input) +
    (outputTokens / 1_000_000) * price.output;
  return usd * 100;
}
