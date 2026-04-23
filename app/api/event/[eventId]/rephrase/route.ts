import { type NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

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
  /** The polished version the attendee should review. May equal original if the
   *  input was already clear — callers can detect and skip the confirm step. */
  polished: string;
  /** True when the polished version is meaningfully different from the original. */
  changed: boolean;
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MIN_LENGTH = 3;
const MAX_LENGTH = 600;

/**
 * Light-touch rewrite of a Dream or Give. Called client-side after the
 * attendee drafts text but before the entry is committed. Framed to the
 * user as an auto-correct — nothing in the response may reveal that it came
 * from an LLM (spec F3: "no AI language should ever surface to the
 * attendee").
 */
export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<RephraseResult>>> {
  const { eventId } = await params;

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
    // Nothing meaningful to rephrase — just echo back so the client keeps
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
  // require onboarding_completed — this route runs during onboarding itself.
  const admin = createAdminClient();
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("id")
    .eq("event_id", eventId)
    .eq("token", body.token)
    .single<Pick<DbAttendee, "id">>();

  if (!attendee) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const noun = kind === "dream" ? "Dream" : "Give";
  const sideNote =
    kind === "dream"
      ? "A Dream is something this person is looking for or hoping to find at the event."
      : "A Give is something this person can offer to others — help, access, expertise, or connections.";

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            `You polish ${noun} descriptions written by community event attendees.`,
            sideNote,
            "Your job: rewrite the text so it is concise and specific while keeping the person's exact intent and voice.",
            "Never add facts the writer did not include. Never remove concrete details (roles, industries, asks, numbers).",
            "If the text is already clear and specific, return it unchanged.",
            'Return JSON: { "polished": string }.',
            "Hard rules for the polished text:",
            "- 1-2 sentences, under 200 characters total.",
            "- Use first-person (I, my) when the original does.",
            "- Plain, warm language. No buzzwords, no marketing voice, no emojis, no hashtags.",
            "- Never reveal that this came from AI. Never reference rewriting, polishing, editing, or suggestions.",
            "- Never start with 'I am looking to' or 'My dream is to' unless the original uses those exact words.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({ original: text }),
        },
      ],
      temperature: 0.3,
      max_tokens: 300,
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
    // Network / LLM failure must never block the attendee from submitting —
    // fall back to the original text so the UI can skip the confirm step.
    return NextResponse.json({
      data: { original: text, polished: text, changed: false },
      success: true,
    });
  }
}
