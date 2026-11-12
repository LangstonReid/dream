import { type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { flaggedByModeration } from "@/lib/ai/moderation";
import { safetyIdentifier } from "@/lib/ai/safety";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { limitRequest } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

interface Body {
  token?: string;
  kind?: "dream" | "give";
  text?: string;
}

interface RephraseResult {
  /** The original text, returned as-is so callers can display both side by side. */
  original: string;
  /** The polished version. May equal original when the input is already clear
   *  or polishing is unavailable. */
  polished: string;
  /** True only when the returned text differs from the original. */
  changed: boolean;
}

const MIN_LENGTH = 3;
const MAX_LENGTH = 600;

/**
 * Light-touch rewrite of a Dream or Give. Called client-side after the
 * attendee drafts text but before the entry is committed. Framed to the
 * user as an auto-correct, nothing in the response may reveal that it came
 * from an LLM (spec F3: "no AI language should ever surface to the
 * attendee").
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<RephraseResult>>> {
  const { eventId } = await params;

  const wait = await limitRequest(request, "rephrase", {
    perIp: [60, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Too many requests. Try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const text = body.text?.trim() ?? "";
  const kind = body.kind;

  if (!body.token) {
    return NextResponse.json(
      { data: null, success: false, message: "Missing token." },
      { status: 400 },
    );
  }
  if (kind !== "dream" && kind !== "give") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "kind must be 'dream' or 'give'.",
      },
      { status: 400 },
    );
  }
  if (text.length < MIN_LENGTH) {
    // Nothing meaningful to rephrase, just echo back so the client keeps
    // what the user typed.
    return NextResponse.json({
      data: { original: text, polished: text, changed: false },
      success: true,
    });
  }
  if (text.length > MAX_LENGTH) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: `Please keep it under ${MAX_LENGTH} characters.`,
      },
      { status: 400 },
    );
  }

  // Token auth: ensure the caller is a real attendee on this event. We don't
  // require onboarding_completed, this route runs during onboarding itself.
  const admin = createAdminClient();
  const { data: attendee } = await findAttendeeRow(
    eventId,
    getAttendeeToken(request, eventId, body.token),
  );

  if (!attendee) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Flagged wording is not sent on; the attendee keeps what they wrote.
  if (await flaggedByModeration([text])) {
    return NextResponse.json({
      data: { original: text, polished: text, changed: false },
      success: true,
    });
  }

  const noun = kind === "dream" ? "Dream" : "Give";
  const sideNote =
    kind === "dream"
      ? "A Dream is something this person is looking for or hoping to find at the event."
      : "A Give is something this person can offer to others, help, access, expertise, or connections.";
  const elaborationGuidance =
    kind === "dream"
      ? "Lightly clarify the Dream's stated goal using details the writer provided plus obvious context from their exact words. If they name a role, industry, topic, or outcome, you may add one short phrase that explains how that named thing would help."
      : "Lightly clarify the Give's stated help or value using details the writer provided plus obvious context from their exact words. If they name a skill, resource, industry, topic, or audience, you may add one short phrase that explains the kind of help being offered.";

  try {
    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(attendee.id),
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            `You polish ${noun} descriptions written by community event attendees.`,
            sideNote,
            "Your job: rewrite and thoughtfully elaborate on the text so it is clear, specific, and useful while keeping the person's exact intent and voice.",
            elaborationGuidance,
            "Do not merely summarize or shorten the original.",
            "Add one modest, relevant clarification when the original is too bare, but only from common meaning already present in the writer's words.",
            "Do not add examples, lists of services, advice, promises, or a call to action unless the writer included them.",
            "Never invent or imply personal facts: credentials, employers, companies, customers, names, locations, relationships, numbers, amounts, dates, timelines, results, resources, or experience.",
            "Never infer private specifics such as who the person knows, what stage they are at, what exact responsibilities they need, or what outcomes they can guarantee.",
            "Never turn a possibility into a claim. When an elaboration would require an unsupported fact, leave it out.",
            "Never remove concrete details (roles, industries, asks, numbers) that the writer provided.",
            "If the text is already clear and specific, return it unchanged.",
            'Return JSON: { "polished": string }.',
            "Hard rules for the polished text:",
            "- Keep the polished text close to the original length. For short originals, 1-2 sentences is usually enough. For detailed originals, preserve concrete details instead of forcing a shorter word count.",
            "- Use first-person (I, my) when the original does.",
            "- Plain, warm language. No buzzwords, no marketing voice, no emojis, no hashtags.",
            "- Never reveal that this came from AI. Never reference rewriting, polishing, editing, or suggestions.", // copy-ok: instructs the model to avoid these words
            "- Never start with 'I am looking to' or 'My dream is to' unless the original uses those exact words.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({ original: text }),
        },
      ],
      temperature: 0.3,
      max_completion_tokens: 450,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as { polished?: unknown };
    const polished =
      typeof parsed.polished === "string" && parsed.polished.trim().length > 0
        ? parsed.polished.trim()
        : text;

    const changed = polished !== text;

    return NextResponse.json({
      data: { original: text, polished, changed },
      success: true,
    });
  } catch {
    // Network / LLM failure must never block the attendee from submitting, // fall back to the original text so the UI can skip the confirm step.
    return NextResponse.json({
      data: { original: text, polished: text, changed: false },
      success: true,
    });
  }
}
