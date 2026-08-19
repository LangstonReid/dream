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
    .select("name, category, status, suggested_gives")
    .eq("id", eventId)
    .single<{
      name: string;
      category: string | null;
      status: string;
      suggested_gives: { description: string; category: string }[] | null;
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

  // Return organizer-authored gives if available (skip AI)
  if (event.suggested_gives && event.suggested_gives.length > 0) {
    return NextResponse.json({ success: true, data: event.suggested_gives });
  }

  const eventContext = event
    ? `Event: "${event.name}"${event.category ? ` (${event.category})` : ""}`
    : "a professional networking event";

  const dreams: { description: string; category: string }[] = body.dreams ?? [];
  const dreamContext =
    dreams.length > 0
      ? `\n\nThe attendee is looking for:\n${dreams
          .map((d, i) => `${i + 1}. "${d.description}" (${d.category})`)
          .join("\n")}`
      : "";

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a helpful assistant generating Give suggestions for a networking event attendee. " +
            "Gives are things an attendee can offer, share, or provide to others at the event. " +
            "Generate exactly 3 specific, realistic Give suggestions relevant to the event context " +
            "and what the attendee is looking for (if provided). " +
            'Each suggestion should be a first-person sentence (e.g. "I can offer...", "I\'m able to connect you with..."). ' +
            'Return JSON: { "suggestions": [{ "description": string, "category": string }] }. ' +
            `Category must be one of: ${VALID_CATEGORIES.join(", ")}.`,
        },
        {
          role: "user",
          content: `${eventContext}${dreamContext}`,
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
