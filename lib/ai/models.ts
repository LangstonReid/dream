/**
 * Every model name the app uses, in one place. Change a tier here, not at a
 * call site. Prices are USD per one million tokens and drive the per-event
 * spend counter in `events.ai_spend_cents`; update them when OpenAI does.
 */

export const EMBEDDING_MODEL = "text-embedding-3-small";

/** Pairwise dream/give scoring and compatibility verification. */
export const SCORING_MODEL = "gpt-5.4-mini-2026-03-17";

/** Short rewrites: email phrasing, intro drafts, tag suggestions, "why". */
export const PHRASING_MODEL = "gpt-4o-mini";

interface Price {
  /** USD per 1M input tokens. */
  input: number;
  /** USD per 1M output tokens. */
  output: number;
}

const PRICES: Record<string, Price> = {
  [EMBEDDING_MODEL]: { input: 0.02, output: 0 },
  [SCORING_MODEL]: { input: 0.4, output: 1.6 },
  [PHRASING_MODEL]: { input: 0.15, output: 0.6 },
};

/** Unknown models are billed at the scoring tier so spend is never under-counted. */
export function costCents(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price = PRICES[model] ?? PRICES[SCORING_MODEL];
  const usd =
    (inputTokens / 1_000_000) * price.input +
    (outputTokens / 1_000_000) * price.output;
  return usd * 100;
}
