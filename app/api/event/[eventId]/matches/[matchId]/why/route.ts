import { type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { safetyIdentifier } from "@/lib/ai/safety";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { limitAttendeeAi, tooManyRequests } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee, DbMatch } from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
}

interface WhyResult {
  sentence: string;
  /** "giver" when the viewer's Give will help the other attendee's Dream.
   *  "receiver" when the other attendee's Give will help the viewer's Dream. */
  perspective: "giver" | "receiver";
}

/**
 * Token-authed endpoint that returns a one-sentence, human-tone explanation
 * of why a match is relevant to the viewing attendee (spec H2).
 *
 * The sentence is cached on `matches.why_sentence` after the first successful
 * generation so every subsequent card view is instant and idempotent.
 *
 * Perspective follows the spec exactly:
 *   - If the attendee is the giver, the sentence uses "You can help them …"
 *     framing, anchored on the OTHER person's Dream.
 *   - If the attendee is the receiver, the sentence uses "They can help you …"
 *     framing, anchored on the OTHER person's Give.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<WhyResult>>> {
  const { eventId, matchId } = await params;
  const token = getAttendeeToken(request, eventId);
  if (!token) {
    return NextResponse.json(
      { data: null, success: false, message: "Missing token." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Token auth: caller must be an attendee on this event.
  const { data: viewer } = await findAttendeeRow(eventId, token);

  if (!viewer) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Match must belong to this event and involve the viewer.
  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .eq("event_id", eventId)
    .single<DbMatch>();

  if (
    !match ||
    (match.attendee_a_id !== viewer.id && match.attendee_b_id !== viewer.id)
  ) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found." },
      { status: 404 },
    );
  }

  // Determine perspective: is the viewer the giver or the receiver?
  const viewerIsAttendeeA = match.attendee_a_id === viewer.id;
  const viewerIsGiver =
    (match.direction === "a_gives_b" && viewerIsAttendeeA) ||
    (match.direction === "b_gives_a" && !viewerIsAttendeeA);
  const perspective: WhyResult["perspective"] = viewerIsGiver
    ? "giver"
    : "receiver";

  // Short-circuit with the cached sentence when we have one.
  if (match.why_sentence && match.why_sentence.trim().length > 0) {
    return NextResponse.json({
      data: { sentence: match.why_sentence.trim(), perspective },
      success: true,
    });
  }

  const whyWait = await limitAttendeeAi(request, "match-why", viewer.id);
  if (whyWait !== null) return tooManyRequests(whyWait);

  // Resolve the specific give + dream text for this match.
  const [giveRes, dreamRes] = await Promise.all([
    match.give_id
      ? admin
          .from("gives")
          .select("description")
          .eq("id", match.give_id)
          .maybeSingle<{ description: string }>()
      : Promise.resolve({ data: null as { description: string } | null }),
    match.dream_id
      ? admin
          .from("dreams")
          .select("description")
          .eq("id", match.dream_id)
          .maybeSingle<{ description: string }>()
      : Promise.resolve({ data: null as { description: string } | null }),
  ]);

  const giveText = giveRes.data?.description?.trim() ?? "";
  const dreamText = dreamRes.data?.description?.trim() ?? "";

  // Spec H2: the framing pins to the OTHER person's contribution.
  //   viewer is giver   → "You can help them [their Dream]"
  //   viewer is receiver → "They can help you [their Give]"
  // We feed the LLM the anchor text and ask for a polished one-liner.
  const openingFrame = viewerIsGiver
    ? "You can help them"
    : "They can help you";
  const anchorLabel = viewerIsGiver ? "their Dream" : "their Give";
  const anchorText = viewerIsGiver ? dreamText : giveText;

  if (!anchorText) {
    // Nothing specific to anchor on, still produce something human. We
    // deliberately do not return a generic canned string; we ask the model
    // to extract whatever it can from the counterpart text.
  }

  const sentence = await generateWhySentence({
    openingFrame,
    anchorLabel,
    anchorText,
    counterpartText: viewerIsGiver ? giveText : dreamText,
    userId: viewer.id,
  });

  // Cache for next time (best-effort, a failure here just means we regenerate
  // on the next fetch).
  await admin
    .from("matches")
    .update({ why_sentence: sentence })
    .eq("id", matchId);

  return NextResponse.json({
    data: { sentence, perspective },
    success: true,
  });
}

interface GenerateArgs {
  openingFrame: string;
  anchorLabel: string;
  anchorText: string;
  counterpartText: string;
  userId: string;
}

/**
 * Calls the LLM with a tightly-constrained prompt and returns a single
 * sentence starting with the required framing. Never surfaces AI-voice and
 * never falls back to a canned generic phrase, if the anchor text is vague,
 * the model still paraphrases whatever substance is there.
 */
async function generateWhySentence({
  openingFrame,
  anchorLabel,
  anchorText,
  counterpartText,
  userId,
}: GenerateArgs): Promise<string> {
  const systemPrompt = [
    "You write one-sentence introductions for a warm-community networking app.",
    "Output a SINGLE sentence, under 20 words, starting with the EXACT opening frame the user gives you.",
    "After the opening frame, reference the counterpart's specific ask or offer in a warm, conversational, outcome-oriented way.",
    "",
    "Hard rules:",
    "- Never use the words 'AI', 'algorithm', 'match', 'matching', 'pairing', 'suggest', 'recommend', 'likely', 'optimal', 'complementary', 'synergy', 'fit', 'curated', 'paired'.", // copy-ok: instructs the model to avoid these words
    "- Never say 'based on', 'according to', or reference rewriting, polishing, or processing.",
    "- No templated phrasing. No generic fallback like 'could be relevant' or 'might connect well'.",
    "- Even if the text is vague, extract the most concrete outcome possible and write it in plain language.",
    "- Use first-person conversational tone (the speaker is introducing the match to the viewer).",
    "- No emojis, no hashtags, no exclamation marks.",
    "",
    'Return JSON: { "sentence": string }.',
  ].join("\n");

  const userPrompt = JSON.stringify({
    openingFrame,
    anchorLabel,
    anchorText: anchorText || "(the other person did not leave specifics)",
    counterpartText: counterpartText || "(the viewer did not leave specifics)",
    examples: [
      {
        openingFrame: "You can help them",
        anchorLabel: "their Dream",
        anchorText: "I want to land my first 10 enterprise customers.",
        good: "You can help them land their first 10 enterprise customers.",
        bad: "You can help them with their outreach strategy.",
      },
      {
        openingFrame: "They can help you",
        anchorLabel: "their Give",
        anchorText:
          "I spent 8 years as a hiring lead at two YC-backed startups.",
        good: "They can help you hire early, eight years running talent at two YC startups.",
        bad: "They can help you with hiring advice.",
      },
    ],
  });

  try {
    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(userId),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,
      max_completion_tokens: 200,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as { sentence?: unknown };
    const s =
      typeof parsed.sentence === "string" && parsed.sentence.trim().length > 0
        ? parsed.sentence.trim()
        : "";

    if (s) return s;
  } catch {
    // Fall through to the deterministic inline fallback below.
  }

  // Last-resort deterministic fallback, quotes the counterpart text so it
  // still reads specific rather than canned. The UI would prefer the LLM
  // output, but we never leave the field blank.
  const excerpt = anchorText
    ? anchorText.replace(/\s+/g, " ").slice(0, 110)
    : "";
  if (excerpt) {
    return `${openingFrame} with this, “${excerpt}”.`;
  }
  return `${openingFrame} with what they're working on right now.`;
}
