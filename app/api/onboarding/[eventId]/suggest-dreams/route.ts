import { type NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const VALID_CATEGORIES = DREAM_GIVE_CATEGORIES.map(
  (category) => category.value,
);

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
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

  if (body?.token) {
    const { data: attendee } = await supabase
      .from("event_attendees")
      .select("id")
      .eq("event_id", eventId)
      .eq("token", body.token)
      .single<{ id: string }>();

    if (!attendee) {
      return NextResponse.json(
        { success: false, data: [], message: "Invalid token." },
        { status: 401 },
      );
    }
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
      model: "gpt-4o-mini",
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
      max_tokens: 400,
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
