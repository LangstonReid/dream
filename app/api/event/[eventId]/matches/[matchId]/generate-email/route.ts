import { type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { safetyIdentifier } from "@/lib/ai/safety";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { limitAttendeeAi, tooManyRequests } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee, DbAttendeeProfile, DbMatch } from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
}

interface GenerateEmailResult {
  subject: string;
  body: string;
  /** Who the viewer is in this match. Useful if the client wants to vary copy. */
  role: "giver" | "receiver";
}

// Enforced by the spec (I3): max 60 tokens per cleaning call.
const CLEAN_MAX_TOKENS = 60;

// Prompts copy-pasted verbatim from spec I4. Do NOT rewrite, the client
// has signed off on the exact wording.
const DREAM_CLEAN_PROMPT = (raw: string) =>
  `You are a precise copy editor. A person submitted the following as their 'Dream', something they are looking for help with, at a networking event

Raw input: "${raw}"

Rules:
- Rewrite as a clean noun phrase or gerund phrase only
- Must read naturally after the words 'looking for help with:'
- Fix all typos, grammar, and casing
- Remove filler words: 'like', 'idk', 'lol', 'basically', 'kind of', 'sort of'
- Do not start with 'I' or any pronoun
- Do not add words, context, or meaning not in the original input
- Do not use quotation marks in your output
- One phrase only, no punctuation at the end
- Maximum 15 words
- Return only the cleaned phrase, nothing else, no explanation`;

const GIVE_CLEAN_PROMPT = (raw: string) =>
  `You are a precise copy editor. A person submitted the following as their 'Give', something they are able and willing to offer others, at a networking event.

Raw input: "${raw}"

Rules:
- Rewrite as a clean noun phrase only
- Must read naturally after the words 'You shared that you can offer:'
- Fix all typos, grammar, and casing
- Remove filler words: 'like', 'idk', 'lol', 'basically', 'kind of', 'sort of'
- Do not start with 'I' or any pronoun
- Do not add words, context, or meaning not in the original input
- Do not use quotation marks in your output
- One phrase only, no punctuation at the end
- Maximum 15 words
- Return only the cleaned phrase, nothing else, no explanation`;

/**
 * Fires one AI cleaning call with the token limit enforced by the spec.
 * Returns null on any failure so callers can fall back to the raw string, * spec I3 says we must never surface a broken template, so nullable output
 * + deterministic fallback is the contract.
 */
async function runCleaningCall(
  prompt: string,
  userId: string,
): Promise<string | null> {
  try {
    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(userId),
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_completion_tokens: CLEAN_MAX_TOKENS,
    });
    const raw = completion.choices[0]?.message?.content?.trim();
    if (!raw) return null;
    // Strip any stray wrapping quotes or trailing punctuation the model may
    // add despite the rules.
    return (
      raw
        .replace(/^["'“”‘’]+/, "")
        .replace(/["'“”‘’]+$/, "")
        .replace(/[.!?]+$/, "")
        .trim() || null
    );
  } catch {
    return null;
  }
}

// ─── Template assembly ───────────────────────────────────────────────────────

interface TemplateArgs {
  theirName: string;
  yourName: string;
  eventName: string;
  /** Cleaned phrase for Template A's "[The dream the receiver is asking for]",
   *  OR cleaned phrase for Template B's "[The Give the giver is offering]". */
  cleanedPhrase: string;
}

// Template A, viewer is the Giver emailing the Receiver.
// Anchors on the receiver's Dream. Copy is verbatim from spec L3, do not
// edit without a matching spec change; the client has signed off on tone.
function buildTemplateA({
  theirName,
  yourName,
  eventName,
  cleanedPhrase,
}: TemplateArgs): { subject: string; body: string } {
  return {
    subject: "someone thought we should meet.",
    body: [
      `Hi ${theirName},`,
      "",
      `I'm ${yourName}, I was matched with you through ${eventName}. Apparently I might be able to help with something you're working on. You shared:`,
      "",
      `"${cleanedPhrase}"`,
      "",
      "I can help! I'd love to see if there's a way I can be useful for your dream.",
      "",
      "No agenda, just thought it was worth a quick hello :)",
      "",
      "Would love to connect via call sometime this week or next, at a time that works for you.",
      "",
      "I hope something good comes from this,",
      yourName,
    ].join("\n"),
  };
}

// Template B, viewer is the Receiver emailing the Giver.
// Anchors on the giver's Give. Copy is verbatim from spec L3.
function buildTemplateB({
  theirName,
  yourName,
  eventName,
  cleanedPhrase,
}: TemplateArgs): { subject: string; body: string } {
  return {
    subject: "someone thought we should meet.",
    body: [
      `Hi ${theirName},`,
      "",
      `I'm ${yourName}, I was matched with you through ${eventName}. I think you might be exactly the kind of person I've been hoping to meet.`,
      "",
      "You shared that you can offer:",
      "",
      `"${cleanedPhrase}"`,
      "",
      "...and from what I understand you're open to helping me get closer to this dream.",
      "",
      "I'd love to connect via a quick call sometime this week or next. Totally open to whatever times work for you :)",
      "",
      "I hope something good comes from this,",
      yourName,
    ].join("\n"),
  };
}

// ─── Route handler ───────────────────────────────────────────────────────────

/**
 * Generate Email for a match (spec I).
 *
 * Flow:
 *   1. Token-auth the viewer
 *   2. Load match + resolve giver/receiver perspective
 *   3. If already generated, return the persisted copy (spec I6, never
 *      regenerate; first write wins)
 *   4. Run the single cleaning call for the current template in parallel with
 *      profile hydration. If the cleaning call fails OR required fields are
 *      missing (dream/give text), fall back to the verbatim template without
 *      substitution. We NEVER leak an unfilled [bracket] to the UI (spec I7).
 *   5. Persist + return
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<GenerateEmailResult>>> {
  const { eventId, matchId } = await params;

  let body: { token?: string } = {};
  try {
    body = (await request.json()) as { token?: string };
  } catch {
    // Token may also come as a query param for convenience.
  }
  const token = body.token ?? getAttendeeToken(request, eventId) ?? undefined;
  if (!token) {
    return NextResponse.json(
      { data: null, success: false, message: "Missing token." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: viewer } = await findAttendeeRow(eventId, token);

  if (!viewer) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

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

  const viewerIsA = match.attendee_a_id === viewer.id;
  const viewerIsGiver =
    (match.direction === "a_gives_b" && viewerIsA) ||
    (match.direction === "b_gives_a" && !viewerIsA);
  const role: GenerateEmailResult["role"] = viewerIsGiver
    ? "giver"
    : "receiver";

  // Spec I6: never regenerate. Check role-specific columns first, then legacy.
  const cachedSubject = viewerIsGiver
    ? (match.giver_email_subject ?? match.generated_email_subject)
    : (match.receiver_email_subject ?? match.generated_email_subject);
  const cachedBody = viewerIsGiver
    ? (match.giver_email_body ?? match.generated_email_body)
    : (match.receiver_email_body ?? match.generated_email_body);

  if (cachedSubject && cachedBody) {
    return NextResponse.json({
      data: { subject: cachedSubject, body: cachedBody, role },
      success: true,
    });
  }

  const emailWait = await limitAttendeeAi(request, "generate-email", viewer.id);
  if (emailWait !== null) return tooManyRequests(emailWait);

  // ── Resolve the counterparty attendee ─────────────────────────────────────
  const otherAttendeeId = viewerIsA ? match.attendee_b_id : match.attendee_a_id;

  // ── Parallel fan-out: counterparty name + event name + raw Dream/Give ─────
  const anchorId = viewerIsGiver ? match.dream_id : match.give_id;
  const anchorTable = viewerIsGiver ? "dreams" : "gives";

  const [
    otherAttendeeRes,
    otherProfileRes,
    eventRes,
    viewerProfileRes,
    anchorRes,
  ] = await Promise.all([
    otherAttendeeId
      ? admin
          .from("event_attendees")
          .select("name")
          .eq("id", otherAttendeeId)
          .single<{ name: string }>()
      : Promise.resolve({ data: null as { name: string } | null }),
    otherAttendeeId
      ? admin
          .from("attendee_profiles")
          .select("full_name")
          .eq("attendee_id", otherAttendeeId)
          .maybeSingle<Pick<DbAttendeeProfile, "full_name">>()
      : Promise.resolve({
          data: null as Pick<DbAttendeeProfile, "full_name"> | null,
        }),
    admin
      .from("events")
      .select("name")
      .eq("id", eventId)
      .single<{ name: string }>(),
    admin
      .from("attendee_profiles")
      .select("full_name")
      .eq("attendee_id", viewer.id)
      .maybeSingle<Pick<DbAttendeeProfile, "full_name">>(),
    anchorId
      ? admin
          .from(anchorTable)
          .select("description")
          .eq("id", anchorId)
          .maybeSingle<{ description: string }>()
      : Promise.resolve({ data: null as { description: string } | null }),
  ]);

  const theirName =
    otherProfileRes.data?.full_name?.trim() ||
    otherAttendeeRes.data?.name?.trim() ||
    "your match";
  const yourName =
    viewerProfileRes.data?.full_name?.trim() || viewer.name?.trim() || "there";
  const eventName = eventRes.data?.name?.trim() || "the event";
  const rawAnchorText =
    anchorRes.data?.description?.trim() || "what you're looking for";

  // ── Run the cleaning call ─────────────────────────────────────────────────
  // Only one is actually needed for the active template, but we keep the
  // surrounding code shaped so adding a second dynamic field in the future is
  // a drop-in `Promise.all`.
  const cleanedPrimary = await runCleaningCall(
    viewerIsGiver
      ? DREAM_CLEAN_PROMPT(rawAnchorText)
      : GIVE_CLEAN_PROMPT(rawAnchorText),
    viewer.id,
  );

  // Spec I3: on cleaning failure, fall back to the raw submission verbatim so
  // the template still reads correctly, the bracket is never shown.
  const cleanedPhrase = cleanedPrimary ?? rawAnchorText;

  const { subject, body: emailBody } = viewerIsGiver
    ? buildTemplateA({ theirName, yourName, eventName, cleanedPhrase })
    : buildTemplateB({ theirName, yourName, eventName, cleanedPhrase });

  // Persist for future visits (spec I6). Best-effort, if the write fails we
  // still return what we generated; next request will simply regenerate.
  await admin
    .from("matches")
    .update(
      viewerIsGiver
        ? { giver_email_subject: subject, giver_email_body: emailBody }
        : { receiver_email_subject: subject, receiver_email_body: emailBody },
    )
    .eq("id", matchId);

  return NextResponse.json({
    data: { subject, body: emailBody, role },
    success: true,
  });
}

// ─── GET, fetch cached email if it exists (used on card mount) ──────────────

/**
 * Lightweight GET for the client-side "does this match already have a
 * generated email?" check. Token-authed like the POST; returns 200 with
 * null fields if nothing has been generated yet so the caller can branch
 * on presence without a 404.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<
  NextResponse<
    ApiResponse<{
      subject: string | null;
      body: string | null;
      role: "giver" | "receiver" | null;
    }>
  >
> {
  const { eventId, matchId } = await params;
  const token = getAttendeeToken(request, eventId);
  if (!token) {
    return NextResponse.json(
      { data: null, success: false, message: "Missing token." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: viewer } = await findAttendeeRow(eventId, token);
  if (!viewer) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { data: match } = await admin
    .from("matches")
    .select(
      "attendee_a_id, attendee_b_id, direction, generated_email_subject, generated_email_body, giver_email_subject, giver_email_body, receiver_email_subject, receiver_email_body",
    )
    .eq("id", matchId)
    .eq("event_id", eventId)
    .single<
      Pick<
        DbMatch,
        | "attendee_a_id"
        | "attendee_b_id"
        | "direction"
        | "generated_email_subject"
        | "generated_email_body"
        | "giver_email_subject"
        | "giver_email_body"
        | "receiver_email_subject"
        | "receiver_email_body"
      >
    >();

  if (
    !match ||
    (match.attendee_a_id !== viewer.id && match.attendee_b_id !== viewer.id)
  ) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found." },
      { status: 404 },
    );
  }

  const viewerIsA = match.attendee_a_id === viewer.id;
  const viewerIsGiver =
    (match.direction === "a_gives_b" && viewerIsA) ||
    (match.direction === "b_gives_a" && !viewerIsA);

  // Return role-specific email, falling back to legacy columns for old matches
  const subj = viewerIsGiver
    ? (match.giver_email_subject ?? match.generated_email_subject)
    : (match.receiver_email_subject ?? match.generated_email_subject);
  const bod = viewerIsGiver
    ? (match.giver_email_body ?? match.generated_email_body)
    : (match.receiver_email_body ?? match.generated_email_body);

  return NextResponse.json({
    data: {
      subject: subj,
      body: bod,
      role: viewerIsGiver ? "giver" : "receiver",
    },
    success: true,
  });
}
