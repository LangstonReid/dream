import { type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { safetyIdentifier } from "@/lib/ai/safety";
import { findAttendeeRow, getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { limitAttendeeAi, tooManyRequests } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
  DbMatch,
} from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ draft: string }>>> {
  const { eventId } = await params;

  const body = (await request.json()) as { token?: string; matchId?: string };
  if (!body.token || !body.matchId) {
    return NextResponse.json(
      { data: null, success: false, message: "token and matchId are required" },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Validate token
  const { data: attendee } = await findAttendeeRow(
    eventId,
    getAttendeeToken(request, eventId, body.token),
  );

  if (!attendee || !attendee.onboarding_completed) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Fetch the match
  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", body.matchId)
    .eq("event_id", eventId)
    .neq("status", "deleted")
    .single<DbMatch>();

  if (!match) {
    return NextResponse.json(
      { data: null, success: false, message: "Match not found" },
      { status: 404 },
    );
  }

  // Verify this attendee is part of the match
  const isAttendeeA = match.attendee_a_id === attendee.id;
  const isAttendeeB = match.attendee_b_id === attendee.id;
  if (!isAttendeeA && !isAttendeeB) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const isGiver =
    (isAttendeeA && match.direction === "a_gives_b") ||
    (isAttendeeB && match.direction === "b_gives_a");

  // ── Return this side's cached draft if already generated ─────────────────
  // Drafts are cached per role. A single shared draft handed the second
  // person a message written in the first person's voice.
  const existingDraft = isGiver
    ? match.giver_draft_text
    : match.receiver_draft_text;
  if (existingDraft) {
    return NextResponse.json({ data: { draft: existingDraft }, success: true });
  }

  const draftWait = await limitAttendeeAi(request, "ai-draft", attendee.id);
  if (draftWait !== null) return tooManyRequests(draftWait);

  // ── Generate draft ────────────────────────────────────────────────────────

  const otherId = isAttendeeA ? match.attendee_b_id : match.attendee_a_id;
  if (!otherId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          "Draft could not be generated at this time. You can still reach out using the email address above.",
      },
      { status: 500 },
    );
  }

  // Parallel fetch both sides
  const [
    myProfileRes,
    myGivesRes,
    myDreamsRes,
    otherAttendeeRes,
    otherProfileRes,
    otherGivesRes,
    otherDreamsRes,
  ] = await Promise.all([
    admin
      .from("attendee_profiles")
      .select("full_name, occupation")
      .eq("attendee_id", attendee.id)
      .maybeSingle<Pick<DbAttendeeProfile, "full_name" | "occupation">>(),
    admin
      .from("gives")
      .select("description")
      .eq("attendee_id", attendee.id)
      .returns<Pick<DbGive, "description">[]>(),
    admin
      .from("dreams")
      .select("description")
      .eq("attendee_id", attendee.id)
      .returns<Pick<DbDream, "description">[]>(),
    admin
      .from("event_attendees")
      .select("name")
      .eq("id", otherId)
      .single<Pick<DbAttendee, "name">>(),
    admin
      .from("attendee_profiles")
      .select("full_name, occupation")
      .eq("attendee_id", otherId)
      .maybeSingle<Pick<DbAttendeeProfile, "full_name" | "occupation">>(),
    admin
      .from("gives")
      .select("description")
      .eq("attendee_id", otherId)
      .returns<Pick<DbGive, "description">[]>(),
    admin
      .from("dreams")
      .select("description")
      .eq("attendee_id", otherId)
      .returns<Pick<DbDream, "description">[]>(),
  ]);

  const myName = myProfileRes.data?.full_name ?? attendee.name;
  const myOccupation = myProfileRes.data?.occupation ?? "";
  const myGives =
    (myGivesRes.data ?? []).map((g) => g.description).join("; ") ||
    "various things";
  const myDreams =
    (myDreamsRes.data ?? []).map((d) => d.description).join("; ") ||
    "various things";

  const theirName =
    otherProfileRes.data?.full_name ?? otherAttendeeRes.data?.name ?? "them";
  const theirOccupation = otherProfileRes.data?.occupation ?? "";
  const theirGives =
    (otherGivesRes.data ?? []).map((g) => g.description).join("; ") ||
    "various things";
  const theirDreams =
    (otherDreamsRes.data ?? []).map((d) => d.description).join("; ") ||
    "various things";

  const prompt = isGiver
    ? `Write a warm, professional intro email from ${myName}${myOccupation ? ` (${myOccupation})` : ""} to ${theirName}${theirOccupation ? ` (${theirOccupation})` : ""}.
${myName} can offer: ${myGives}
${theirName} is looking for: ${theirDreams}
Keep it under 120 words. First person, friendly tone. No subject line. Sign off with ${myName}'s name.`
    : `Write a warm, professional intro email from ${myName}${myOccupation ? ` (${myOccupation})` : ""} to ${theirName}${theirOccupation ? ` (${theirOccupation})` : ""}.
${myName} is looking for: ${myDreams}
${theirName} can offer: ${theirGives}
Keep it under 120 words. First person, friendly tone. Express genuine interest in what they offer. No subject line. Sign off with ${myName}'s name.`;

  try {
    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(attendee.id),
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 200,
      temperature: 0.7,
    });

    const draft = completion.choices[0]?.message?.content?.trim() ?? "";
    if (!draft) throw new Error("Empty response");

    // Persist this side's draft so it is never regenerated
    await admin
      .from("matches")
      .update(
        isGiver ? { giver_draft_text: draft } : { receiver_draft_text: draft },
      )
      .eq("id", match.id);

    return NextResponse.json({ data: { draft }, success: true });
  } catch {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          "Draft could not be generated at this time. You can still reach out using the email address above.",
      },
      { status: 500 },
    );
  }
}
