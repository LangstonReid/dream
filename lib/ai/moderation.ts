import { MODERATION_MODEL } from "@/lib/ai/models";
import { openai } from "@/lib/clients/openai";

/**
 * True when OpenAI's moderation flags any of the texts an attendee wrote.
 * The endpoint is free. Text is checked where it is saved, so what reaches the
 * embedding, scoring and wording calls has already passed.
 *
 * If the check itself fails (outage, kill switch, bad key) the text is let
 * through: moderation must never stop someone from finishing, and the
 * failure is already in the call log.
 */
export async function flaggedByModeration(texts: string[]): Promise<boolean> {
  const input = texts.map((t) => t.trim()).filter(Boolean);
  if (input.length === 0) return false;
  try {
    const res = await openai.moderations.create({
      model: MODERATION_MODEL,
      input,
    });
    return res.results.some((r) => r.flagged);
  } catch {
    return false;
  }
}
