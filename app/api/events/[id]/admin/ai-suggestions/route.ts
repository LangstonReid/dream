import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { eventsService, matchSuggestionsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AISuggestion {
  id: string;
  attendeeAId: string;
  attendeeAName: string;
  attendeeBId: string;
  attendeeBName: string;
  attendeeAGive: string;
  attendeeBDream: string;
  attendeeAOccupation: string;
  attendeeBOccupation: string;
  reasoning: string;
  confidence: number;
}

interface AttendeeData {
  id: string;
  name: string;
  occupation: string;
  dreams: {
    id: string;
    description: string;
    category: string | null;
    tags: string[];
  }[];
  gives: {
    id: string;
    description: string;
    category: string | null;
    tags: string[];
  }[];
}

// ─── Shared auth + attendee/profile/dream/give hydration ─────────────────────

interface AuthedContext {
  userId: string;
  eventId: string;
  tenantId: string;
}

type AuthResult =
  | { ok: true; context: AuthedContext }
  | { ok: false; response: NextResponse<ApiResponse<AISuggestion[]>> };

async function authorizeOrganizer(
  supabase: SupabaseClient,
  eventId: string,
): Promise<AuthResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { data: null, success: false, message: "Unauthorized" },
        { status: 401 },
      ),
    };
  }

  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", user.id)
      .single<{ user_role: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";

  if (!event) {
    return {
      ok: false,
      response: NextResponse.json(
        { data: null, success: false, message: "Event not found" },
        { status: 404 },
      ),
    };
  }
  if (event.organizerId !== user.id && !isSuperAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { data: null, success: false, message: "Forbidden" },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    context: { userId: user.id, eventId, tenantId: event.tenantId },
  };
}

async function loadAttendees(
  supabase: SupabaseClient,
  eventId: string,
): Promise<{
  attendees: AttendeeData[];
  attendeeMap: Map<string, AttendeeData>;
}> {
  const [attendeesRes, profilesRes, dreamsRes, givesRes] = await Promise.all([
    supabase
      .from("event_attendees")
      .select("id, name, email")
      .eq("event_id", eventId),
    supabase
      .from("attendee_profiles")
      .select("attendee_id, full_name, occupation")
      .eq("event_id", eventId),
    supabase
      .from("dreams")
      .select("id, attendee_id, description, category, tags")
      .eq("event_id", eventId),
    supabase
      .from("gives")
      .select("id, attendee_id, description, category, tags")
      .eq("event_id", eventId),
  ]);

  const profileMap = new Map(
    (
      (profilesRes.data ?? []) as Array<{
        attendee_id: string;
        full_name: string;
        occupation: string;
      }>
    ).map((p) => [p.attendee_id, p]),
  );

  const dreamsByAttendee = new Map<string, AttendeeData["dreams"]>();
  for (const d of (dreamsRes.data ?? []) as Array<{
    id: string;
    attendee_id: string | null;
    description: string;
    category: string | null;
    tags: string[] | null;
  }>) {
    if (!d.attendee_id) continue;
    const list = dreamsByAttendee.get(d.attendee_id) ?? [];
    list.push({
      id: d.id,
      description: d.description,
      category: d.category,
      tags: d.tags ?? [],
    });
    dreamsByAttendee.set(d.attendee_id, list);
  }

  const givesByAttendee = new Map<string, AttendeeData["gives"]>();
  for (const g of (givesRes.data ?? []) as Array<{
    id: string;
    attendee_id: string | null;
    description: string;
    category: string | null;
    tags: string[] | null;
  }>) {
    if (!g.attendee_id) continue;
    const list = givesByAttendee.get(g.attendee_id) ?? [];
    list.push({
      id: g.id,
      description: g.description,
      category: g.category,
      tags: g.tags ?? [],
    });
    givesByAttendee.set(g.attendee_id, list);
  }

  const attendees: AttendeeData[] = (
    (attendeesRes.data ?? []) as Array<{
      id: string;
      name: string;
      email: string;
    }>
  ).map((a) => {
    const prof = profileMap.get(a.id);
    return {
      id: a.id,
      name: prof?.full_name ?? a.name,
      occupation: prof?.occupation ?? "",
      dreams: dreamsByAttendee.get(a.id) ?? [],
      gives: givesByAttendee.get(a.id) ?? [],
    };
  });

  return { attendees, attendeeMap: new Map(attendees.map((a) => [a.id, a])) };
}

function pickDescription(items: { description: string }[]): string {
  return items[0]?.description ?? "";
}

// ─── GET — list pending_review suggestions for this event ────────────────────

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AISuggestion[]>>> {
  const supabase = createClient(cookies());
  const { id: eventId } = await params;

  const auth = await authorizeOrganizer(supabase, eventId);
  if (!auth.ok) return auth.response;

  const pendingRes = await matchSuggestionsService.listPendingByEvent(
    supabase,
    eventId,
  );
  if (pendingRes.error || !pendingRes.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: pendingRes.error ?? "Failed to load suggestions.",
      },
      { status: 500 },
    );
  }

  if (pendingRes.data.length === 0) {
    return NextResponse.json({ data: [], success: true });
  }

  const { attendeeMap } = await loadAttendees(supabase, eventId);

  const hydrated: AISuggestion[] = pendingRes.data
    .map((s): AISuggestion | null => {
      if (!s.attendeeAId || !s.attendeeBId) return null;
      const giver = attendeeMap.get(s.attendeeAId);
      const receiver = attendeeMap.get(s.attendeeBId);
      if (!giver || !receiver) return null;
      return {
        id: s.id,
        attendeeAId: s.attendeeAId,
        attendeeAName: giver.name,
        attendeeBId: s.attendeeBId,
        attendeeBName: receiver.name,
        attendeeAGive: s.giveDescription ?? pickDescription(giver.gives),
        attendeeBDream: s.dreamDescription ?? pickDescription(receiver.dreams),
        attendeeAOccupation: giver.occupation,
        attendeeBOccupation: receiver.occupation,
        reasoning: s.reasoning ?? "",
        confidence: s.confidence ?? 0,
      };
    })
    .filter((s): s is AISuggestion => s !== null)
    .sort((a, b) => b.confidence - a.confidence);

  return NextResponse.json({ data: hydrated, success: true });
}

// ─── POST — generate + persist new AI suggestions ───────────────────────────

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AISuggestion[]>>> {
  const supabase = createClient(cookies());
  const { id: eventId } = await params;

  const auth = await authorizeOrganizer(supabase, eventId);
  if (!auth.ok) return auth.response;

  // ── Gather attendee data ─────────────────────────────────────────────────

  const { attendees, attendeeMap } = await loadAttendees(supabase, eventId);

  // Only include attendees who have at least one dream or give
  const eligible = attendees.filter(
    (a) => a.dreams.length > 0 || a.gives.length > 0,
  );

  if (eligible.length < 2) {
    return NextResponse.json({
      data: [],
      success: true,
      message:
        "No new suggestions available. All possible pairs have already been matched or reviewed.",
    });
  }

  // ── Fetch existing matches, decided suggestions, and pending suggestions ──

  const [matchesRes, decidedRes, pendingRes] = await Promise.all([
    supabase
      .from("matches")
      .select("attendee_a_id, attendee_b_id")
      .eq("event_id", eventId)
      .neq("status", "deleted"),
    supabase
      .from("match_suggestions")
      .select("attendee_a_id, attendee_b_id")
      .eq("event_id", eventId)
      .in("status", ["approved", "rejected"]),
    supabase
      .from("match_suggestions")
      .select("attendee_a_id, attendee_b_id")
      .eq("event_id", eventId)
      .eq("status", "pending_review"),
  ]);

  const excludedPairs = new Set<string>();

  const addPair = (
    a: string | null | undefined,
    b: string | null | undefined,
  ) => {
    if (a && b) {
      excludedPairs.add(`${a}:${b}`);
      excludedPairs.add(`${b}:${a}`);
    }
  };

  for (const m of (matchesRes.data ?? []) as Array<{
    attendee_a_id: string | null;
    attendee_b_id: string | null;
  }>) {
    addPair(m.attendee_a_id, m.attendee_b_id);
  }
  for (const s of (decidedRes.data ?? []) as Array<{
    attendee_a_id: string | null;
    attendee_b_id: string | null;
  }>) {
    addPair(s.attendee_a_id, s.attendee_b_id);
  }
  for (const s of (pendingRes.data ?? []) as Array<{
    attendee_a_id: string | null;
    attendee_b_id: string | null;
  }>) {
    addPair(s.attendee_a_id, s.attendee_b_id);
  }

  // ── Build OpenAI prompt ──────────────────────────────────────────────────

  const attendeeSummaries = eligible.map((a) => ({
    id: a.id,
    name: a.name,
    occupation: a.occupation,
    dreams: a.dreams.map((d) => ({
      description: d.description,
      category: d.category,
      tags: d.tags,
    })),
    gives: a.gives.map((g) => ({
      description: g.description,
      category: g.category,
      tags: g.tags,
    })),
  }));

  const excludedList = [...excludedPairs]
    .map((p) => p.replace(":", " ↔ "))
    .join(", ");

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "You pair people at an invite-only community event.",
            "For every pairing, one person is the Giver (offering something from their Give) and the other is the Receiver (whose Dream is being fulfilled).",
            "Use occupation, categories, tags, and the exact wording of their Give and Dream to find strong pairings.",
            'Return JSON: { "suggestions": [{ "giverAttendeeId": string, "receiverAttendeeId": string, "giverGiveDescription": string, "receiverDreamDescription": string, "reasoning": string, "confidence": number }] }.',
            "Return up to 10 suggestions ranked by confidence (0-100). Do NOT suggest a pair whose IDs appear in the excluded pairs list. Each attendee may appear in multiple suggestions.",
            "",
            "Reasoning rules — read carefully:",
            "- Write ONE sentence, 20 words or fewer, that a friend introducing them in person would actually say.",
            "- Reference something concrete from BOTH the Give and the Dream — a topic, a skill, a specific ask.",
            "- Sound human and conversational. No hedging, no marketing voice.",
            "- Never use the words 'AI', 'algorithm', 'semantic', 'match', 'matching', 'pairing', 'suggest', 'recommend', 'likely', 'optimal', 'complementary', 'synergy', or 'fit'. Never reveal that this was computer-generated.",
            "- Do not start with 'Because', 'This match', 'They both', 'Since', or any other formulaic opener.",
            "- Bad: 'This is a strong complementary match between a Giver and Receiver.'",
            "- Good: 'Priya mentors first-time founders on fundraising, which is exactly where Alex is stuck right now.'",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            attendees: attendeeSummaries,
            excludedPairs: excludedList || "none",
          }),
        },
      ],
      temperature: 0.6,
      max_tokens: 2000,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as {
      suggestions?: Array<{
        giverAttendeeId: string;
        receiverAttendeeId: string;
        giverGiveDescription: string;
        receiverDreamDescription: string;
        reasoning: string;
        confidence: number;
      }>;
    };

    // Filter and de-duplicate against exclusions + within this batch
    const batchPairs = new Set<string>();
    const filtered = (parsed.suggestions ?? [])
      .filter((s) => {
        if (
          !attendeeMap.has(s.giverAttendeeId) ||
          !attendeeMap.has(s.receiverAttendeeId)
        )
          return false;
        if (s.giverAttendeeId === s.receiverAttendeeId) return false;
        const key = `${s.giverAttendeeId}:${s.receiverAttendeeId}`;
        if (excludedPairs.has(key)) return false;
        if (
          batchPairs.has(key) ||
          batchPairs.has(`${s.receiverAttendeeId}:${s.giverAttendeeId}`)
        )
          return false;
        batchPairs.add(key);
        return true;
      })
      .sort((a, b) => b.confidence - a.confidence);

    if (filtered.length === 0) {
      // Fall back to whatever is already pending so the UI still has rows to show
      const existing = await matchSuggestionsService.listPendingByEvent(
        supabase,
        eventId,
      );
      if (existing.data && existing.data.length > 0) {
        // Let the caller do another GET to hydrate; signal empty new-generation here.
        return NextResponse.json({
          data: [],
          success: true,
          message:
            "No new suggestions generated. Existing pending suggestions remain.",
        });
      }
      return NextResponse.json({
        data: [],
        success: true,
        message:
          "No new suggestions available. All possible pairs have already been matched or reviewed.",
      });
    }

    // Persist as pending_review rows — include confidence and the exact
    // give/dream text the AI considered so the Generate tab can render the
    // full (untruncated) strings and a stable likelihood percentage.
    const inserted = await matchSuggestionsService.insertPendingBatch(
      supabase,
      eventId,
      filtered.map((s) => ({
        attendeeAId: s.giverAttendeeId,
        attendeeBId: s.receiverAttendeeId,
        reasoning: s.reasoning,
        confidence: Math.round(Math.min(100, Math.max(0, s.confidence ?? 0))),
        giveDescription: s.giverGiveDescription,
        dreamDescription: s.receiverDreamDescription,
      })),
    );

    if (inserted.error || !inserted.data) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: inserted.error ?? "Failed to save suggestions.",
        },
        { status: 500 },
      );
    }

    // Zip persisted rows (which have ids) with original AI output (which has confidence + descriptions)
    const keyToAI = new Map(
      filtered.map((s) => [`${s.giverAttendeeId}:${s.receiverAttendeeId}`, s]),
    );

    const suggestions: AISuggestion[] = inserted.data
      .map((row): AISuggestion | null => {
        if (!row.attendeeAId || !row.attendeeBId) return null;
        const ai = keyToAI.get(`${row.attendeeAId}:${row.attendeeBId}`);
        const giver = attendeeMap.get(row.attendeeAId);
        const receiver = attendeeMap.get(row.attendeeBId);
        if (!giver || !receiver) return null;
        return {
          id: row.id,
          attendeeAId: row.attendeeAId,
          attendeeAName: giver.name,
          attendeeBId: row.attendeeBId,
          attendeeBName: receiver.name,
          attendeeAGive:
            ai?.giverGiveDescription ?? pickDescription(giver.gives),
          attendeeBDream:
            ai?.receiverDreamDescription ?? pickDescription(receiver.dreams),
          attendeeAOccupation: giver.occupation,
          attendeeBOccupation: receiver.occupation,
          reasoning: row.reasoning ?? ai?.reasoning ?? "",
          confidence: ai ? Math.min(100, Math.max(0, ai.confidence)) : 0,
        };
      })
      .filter((s): s is AISuggestion => s !== null)
      .sort((a, b) => b.confidence - a.confidence);

    return NextResponse.json({ data: suggestions, success: true });
  } catch {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Suggestions could not be loaded. Please try again.",
      },
      { status: 500 },
    );
  }
}
