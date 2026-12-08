import { type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { safetyIdentifier } from "@/lib/ai/safety";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { limitRequest } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const VALID_CATEGORIES = DREAM_GIVE_CATEGORIES.map(
  (category) => category.value,
);

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;

  const wait = await limitRequest(req, "suggest-dreams", {
    perIp: [60, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many requests. Try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }
  const supabase = createAdminClient();

  const body = await req.json().catch(() => null);

  // Validate: either a valid token OR the event must simply be active (Path B before email capture)
  const { data: event } = await supabase
    .from("events")
    .select("name, category, status, suggested_dreams")
    .eq("id", eventId)
    .single<{
      name: string;
      category: string | null;
      status: string;
      suggested_dreams: { description: string; category: string }[] | null;
    }>();

  if (!event || event.status !== "active") {
    return NextResponse.json(
      { success: false, data: [], message: "Event not available." },
      { status: 404 },
    );
  }

  // Requires a valid attendee token (cookie or body): these call the model.
  const { data: attendee } = await findAttendeeRow(
    eventId,
    getAttendeeToken(req, eventId, body?.token),
  );

  if (!attendee) {
    return NextResponse.json(
      { success: false, data: [], message: "Invalid token." },
      { status: 401 },
    );
  }

  // Return organizer-authored dreams if available (skip AI)
  if (event.suggested_dreams && event.suggested_dreams.length > 0) {
    return NextResponse.json({ success: true, data: event.suggested_dreams });
  }

  const eventContext = event
    ? `Event: "${event.name}"${event.category ? ` (${event.category})` : ""}`
    : "a professional networking event";

  try {
    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(attendee.id),
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a helpful assistant generating Dream suggestions for a networking event attendee. " +
            "Dreams are things an attendee wants to receive, find, or achieve through the event. " +
            "Generate exactly 3 specific, realistic Dream suggestions relevant to the event context. " +
            'Each suggestion should be a first-person sentence (e.g. "I\'m looking for..."). ' +
            'Return JSON: { "suggestions": [{ "description": string, "category": string }] }. ' +
            `Category must be one of: ${VALID_CATEGORIES.join(", ")}.`,
        },
        {
          role: "user",
          content: eventContext,
        },
      ],
      temperature: 0.7,
      max_completion_tokens: 400,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as {
      suggestions?: { description: string; category: string }[];
    };

    const suggestions = (parsed.suggestions ?? []).slice(0, 3).map((s) => ({
      description: s.description,
      category: VALID_CATEGORIES.includes(s.category) ? s.category : "other",
    }));

    return NextResponse.json({ success: true, data: suggestions });
  } catch {
    return NextResponse.json({
      success: false,
      data: [],
      message:
        "Suggestions could not be loaded at this time. You can continue without them.",
    });
  }
}
