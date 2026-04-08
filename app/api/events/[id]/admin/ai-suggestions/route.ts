import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import OpenAI from 'openai';

import { createClient } from '@/lib/supabase/server';
import { eventsService } from '@/lib/services';
import type { ApiResponse } from '@/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AISuggestion {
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
  dreams: { id: string; description: string; category: string | null; tags: string[] }[];
  gives: { id: string; description: string; category: string | null; tags: string[] }[];
}

// ─── POST — trigger AI match suggestions ──────────────────────────────────────

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AISuggestion[]>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ data: null, success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id: eventId } = await params;

  // Verify organizer or super_admin
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase.from('users_profiles').select('user_role').eq('id', user.id).single<{ user_role: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === 'super_admin';

  if (!event) {
    return NextResponse.json({ data: null, success: false, message: 'Event not found' }, { status: 404 });
  }
  if (event.organizerId !== user.id && !isSuperAdmin) {
    return NextResponse.json({ data: null, success: false, message: 'Forbidden' }, { status: 403 });
  }

  // ── Gather attendee data ─────────────────────────────────────────────────

  const [attendeesRes, profilesRes, dreamsRes, givesRes] = await Promise.all([
    supabase.from('event_attendees').select('id, name, email').eq('event_id', eventId),
    supabase.from('attendee_profiles').select('attendee_id, full_name, occupation').eq('event_id', eventId),
    supabase.from('dreams').select('id, attendee_id, description, category, tags').eq('event_id', eventId),
    supabase.from('gives').select('id, attendee_id, description, category, tags').eq('event_id', eventId),
  ]);

  const profileMap = new Map(
    ((profilesRes.data ?? []) as Array<{ attendee_id: string; full_name: string; occupation: string }>)
      .map((p) => [p.attendee_id, p])
  );

  const dreamsByAttendee = new Map<string, AttendeeData['dreams']>();
  for (const d of (dreamsRes.data ?? []) as Array<{ id: string; attendee_id: string | null; description: string; category: string | null; tags: string[] | null }>) {
    if (!d.attendee_id) continue;
    const list = dreamsByAttendee.get(d.attendee_id) ?? [];
    list.push({ id: d.id, description: d.description, category: d.category, tags: d.tags ?? [] });
    dreamsByAttendee.set(d.attendee_id, list);
  }

  const givesByAttendee = new Map<string, AttendeeData['gives']>();
  for (const g of (givesRes.data ?? []) as Array<{ id: string; attendee_id: string | null; description: string; category: string | null; tags: string[] | null }>) {
    if (!g.attendee_id) continue;
    const list = givesByAttendee.get(g.attendee_id) ?? [];
    list.push({ id: g.id, description: g.description, category: g.category, tags: g.tags ?? [] });
    givesByAttendee.set(g.attendee_id, list);
  }

  const attendees: AttendeeData[] = ((attendeesRes.data ?? []) as Array<{ id: string; name: string; email: string }>).map((a) => {
    const prof = profileMap.get(a.id);
    return {
      id: a.id,
      name: prof?.full_name ?? a.name,
      occupation: prof?.occupation ?? '',
      dreams: dreamsByAttendee.get(a.id) ?? [],
      gives: givesByAttendee.get(a.id) ?? [],
    };
  });

  // Only include attendees who have at least one dream or give
  const eligible = attendees.filter((a) => a.dreams.length > 0 || a.gives.length > 0);

  if (eligible.length < 2) {
    return NextResponse.json({
      data: [],
      success: true,
      message: 'No new suggestions available. All possible pairs have already been matched or reviewed.',
    });
  }

  // ── Fetch existing matches and rejected suggestions to exclude ───────────

  const [matchesRes, suggestionsRes] = await Promise.all([
    supabase
      .from('matches')
      .select('attendee_a_id, attendee_b_id')
      .eq('event_id', eventId)
      .neq('status', 'deleted'),
    supabase
      .from('match_suggestions')
      .select('attendee_a_id, attendee_b_id')
      .eq('event_id', eventId)
      .in('status', ['approved', 'rejected']),
  ]);

  const excludedPairs = new Set<string>();

  for (const m of (matchesRes.data ?? []) as Array<{ attendee_a_id: string | null; attendee_b_id: string | null }>) {
    if (m.attendee_a_id && m.attendee_b_id) {
      excludedPairs.add(`${m.attendee_a_id}:${m.attendee_b_id}`);
      excludedPairs.add(`${m.attendee_b_id}:${m.attendee_a_id}`);
    }
  }

  for (const s of (suggestionsRes.data ?? []) as Array<{ attendee_a_id: string | null; attendee_b_id: string | null }>) {
    if (s.attendee_a_id && s.attendee_b_id) {
      excludedPairs.add(`${s.attendee_a_id}:${s.attendee_b_id}`);
      excludedPairs.add(`${s.attendee_b_id}:${s.attendee_a_id}`);
    }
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

  const excludedList = [...excludedPairs].map((p) => p.replace(':', ' ↔ ')).join(', ');

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a matchmaking assistant for a networking event. ' +
            'Your job is to suggest the best matches between attendees based on complementary Dreams and Gives. ' +
            'A match pairs a Giver (someone whose Give addresses a need) with a Receiver (someone whose Dream is fulfilled). ' +
            'Consider occupation, categories, tags, and description semantics to find the strongest pairings. ' +
            'Return JSON: { "suggestions": [{ "giverAttendeeId": string, "receiverAttendeeId": string, "giverGiveDescription": string, "receiverDreamDescription": string, "reasoning": string, "confidence": number }] }. ' +
            '"confidence" is a score from 0 to 100 indicating match quality. ' +
            'Return up to 10 suggestions, ranked by confidence (highest first). ' +
            'Do NOT suggest a pair if both attendee IDs appear in the excluded pairs list. ' +
            'Each attendee can appear in multiple suggestions.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            attendees: attendeeSummaries,
            excludedPairs: excludedList || 'none',
          }),
        },
      ],
      temperature: 0.6,
      max_tokens: 2000,
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';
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

    // Map and filter suggestions
    const attendeeMap = new Map(eligible.map((a) => [a.id, a]));

    const suggestions: AISuggestion[] = (parsed.suggestions ?? [])
      .filter((s) => {
        // Verify both attendees exist in our event
        if (!attendeeMap.has(s.giverAttendeeId) || !attendeeMap.has(s.receiverAttendeeId)) return false;
        // Exclude already matched / rejected
        if (excludedPairs.has(`${s.giverAttendeeId}:${s.receiverAttendeeId}`)) return false;
        // Exclude self-matches
        if (s.giverAttendeeId === s.receiverAttendeeId) return false;
        return true;
      })
      .map((s) => {
        const giver = attendeeMap.get(s.giverAttendeeId)!;
        const receiver = attendeeMap.get(s.receiverAttendeeId)!;
        return {
          attendeeAId: s.giverAttendeeId,
          attendeeAName: giver.name,
          attendeeBId: s.receiverAttendeeId,
          attendeeBName: receiver.name,
          attendeeAGive: s.giverGiveDescription,
          attendeeBDream: s.receiverDreamDescription,
          attendeeAOccupation: giver.occupation,
          attendeeBOccupation: receiver.occupation,
          reasoning: s.reasoning,
          confidence: Math.min(100, Math.max(0, s.confidence)),
        };
      })
      .sort((a, b) => b.confidence - a.confidence);

    if (suggestions.length === 0) {
      return NextResponse.json({
        data: [],
        success: true,
        message: 'No new suggestions available. All possible pairs have already been matched or reviewed.',
      });
    }

    return NextResponse.json({ data: suggestions, success: true });
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: 'AI suggestions could not be loaded. Please try again.' },
      { status: 500 },
    );
  }
}
