import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { openai } from "@/lib/clients/openai";

const MODEL = PHRASING_MODEL;

export type PhrasingContext =
  | "match_dreamer_dream"
  | "match_dreamer_give_offer"
  | "match_giver_give"
  | "match_giver_dream"
  | "reminder_dreamer_dream"
  | "reminder_giver_dream"
  | "followup_dream_label"
  | "followup_give_label";

interface PhraseInput {
  /** Raw Dream or Give text from the database (one or many descriptions joined). */
  raw: string;
  context: PhrasingContext;
  /** Optional: the matched person's first name for naming clarity in the rephrase. */
  matchedFirstName?: string;
}

const SYSTEM = `You rewrite short user-submitted notes into a single clean sentence for a transactional email.

Rules:
- Output ONE sentence only. No quotes, no preamble, no trailing period optional but allowed.
- Continue the carrier sentence naturally, your output is dropped into a slot mid-sentence (e.g. "You mentioned you're looking for ___."). Use a noun phrase or "-ing" clause, NOT a full sentence starting with a capital.
- Be specific to what was written. Keep concrete details (industries, roles, amounts, types). Cut filler.
- Sound human, warm, and direct. No corporate voice.
- NEVER mention AI, algorithms, "our system", "matched", "generated", or "based on", none of that meta language.
- NEVER fabricate facts not in the source. If the source is empty or unparseable, return a generic but plausible noun phrase ("connections in their field", "support with their next move").
- 8-22 words is the target length. Hard max 30 words.`;

const PROMPTS: Record<
  PhrasingContext,
  (raw: string, matched?: string) => string
> = {
  match_dreamer_dream: (raw) =>
    `The recipient is the dreamer. They wrote about what they want / are looking for. Rephrase as a noun phrase that completes: "You mentioned you're looking for ___."

Source:
${raw}`,

  match_dreamer_give_offer: (raw, matched) =>
    `The dreamer is reading this. The giver (${matched ?? "the matched person"}) wrote about what they can offer. Rephrase from the giver's perspective as something they can offer the dreamer, completing: "${matched ?? "They"} wanted our help reaching out in order to offer you ___." Make it map naturally to a dream.

Source (the giver's offer):
${raw}`,

  match_giver_give: (raw) =>
    `The recipient is the giver. They wrote about what they can offer. Rephrase as a noun phrase / "-ing" clause completing: "You recently shared that you can offer ___."

Source:
${raw}`,

  match_giver_dream: (raw, matched) =>
    `The giver is reading this. The dreamer (${matched ?? "the matched person"}) wrote about what they want. Rephrase from the dreamer's perspective as their goal, completing: "Their goal is ___." Map it to be supportable by the giver's offer.

Source (the dreamer's dream):
${raw}`,

  reminder_dreamer_dream: (raw) =>
    `The dreamer is reading a reminder. Rephrase what they want as a short specific phrase that completes the sentence: "[the matched person] is offering you ___." (Their dream, not the giver's offer.)

Source:
${raw}`,

  reminder_giver_dream: (raw, matched) =>
    `The giver is reading a reminder. Rephrase the dreamer's goal as a short phrase from the giver's perspective on what they're supporting, completing: "${matched ?? "their match"}'s dream of ___."

Source:
${raw}`,

  followup_dream_label: (raw) =>
    `The dreamer is reading a post-event follow-up. Rephrase their Dream as a short standalone phrase that fits below a "YOUR DREAM" pill label on a match card. 5-12 words. Title-case-ish but not capitalized, natural sentence case. Example: "Seed-stage investor intros in B2B SaaS."

Source:
${raw}`,

  followup_give_label: (raw) =>
    `The giver is reading a post-event follow-up. Rephrase their Give as a short standalone phrase that fits below a "YOUR GIVE" pill label on a match card. 5-12 words. Natural sentence case. Example: "Intros to seed-stage investors in B2B."

Source:
${raw}`,
};

/**
 * Rewrite raw Dream/Give field text into one clean sentence scoped to the email context.
 * Always returns something usable, falls back to a generic phrase on any error.
 */
export async function phraseForEmail(input: PhraseInput): Promise<string> {
  const trimmed = input.raw.trim();
  if (!trimmed) return fallbackPhrase(input.context);

  try {
    const userMsg = PROMPTS[input.context](trimmed, input.matchedFirstName);
    const completion = await openai.chat.completions.create({
      model: MODEL,
      reasoning_effort: PHRASING_REASONING,
      temperature: 0.4,
      max_completion_tokens: 80,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userMsg },
      ],
    });

    const out = completion.choices[0]?.message?.content?.trim();
    if (!out) return fallbackPhrase(input.context);

    return cleanPhrase(out);
  } catch {
    return fallbackPhrase(input.context);
  }
}

function cleanPhrase(s: string): string {
  let cleaned = s.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  cleaned = cleaned.replace(/[.!?]+$/, "");
  cleaned = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  return cleaned;
}

function fallbackPhrase(ctx: PhrasingContext): string {
  switch (ctx) {
    case "match_dreamer_dream":
      return "support with the goals you shared";
    case "match_dreamer_give_offer":
      return "real, hands-on support that lines up with what you shared";
    case "match_giver_give":
      return "help with the things you shared you could support";
    case "match_giver_dream":
      return "making real progress on what they shared";
    case "reminder_dreamer_dream":
      return "real support with what you shared";
    case "reminder_giver_dream":
      return "making meaningful progress on what they shared";
    case "followup_dream_label":
      return "the goals you shared";
    case "followup_give_label":
      return "the support you offered";
  }
}

/**
 * Combine multiple Dream or Give descriptions into a single source string.
 * The AI rewriter handles the rest. Cap to keep prompt tokens predictable.
 */
export function combineDescriptions(items: { description: string }[]): string {
  return items
    .map((i) => i.description)
    .filter(Boolean)
    .join(" • ")
    .slice(0, 1200);
}
