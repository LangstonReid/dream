import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

import { createAdminClient } from '@/lib/supabase/admin';
import type { DbAttendee } from '@/types/database';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const VALID_CATEGORIES = [
  'travel', 'mentorship', 'career', 'introductions',
  'funding', 'collaboration', 'other',
];

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
  const supabase = createAdminClient();

  const body = await req.json().catch(() => null);
  if (!body?.token || !body?.occupation) {
    return NextResponse.json(
      { success: false, data: [], message: 'Missing token or occupation.' },
      { status: 400 }
    );
  }

  // Validate token
  const { data: attendee } = await supabase
    .from('event_attendees')
    .select('id')
    .eq('event_id', eventId)
    .eq('token', body.token)
    .single<Pick<DbAttendee, 'id'>>();

  if (!attendee) {
    return NextResponse.json(
      { success: false, data: [], message: 'Invalid token.' },
      { status: 401 }
    );
  }

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant generating Dream suggestions for a networking event attendee. ' +
            'Dreams are things an attendee wants to receive, find, or achieve through the event. ' +
            'Generate exactly 3 specific, realistic Dream suggestions based on the attendee\'s occupation. ' +
            'Each suggestion should be a first-person sentence (e.g. "I\'m looking for..."). ' +
            'Return JSON: { "suggestions": [{ "description": string, "category": string }] }. ' +
            `Category must be one of: ${VALID_CATEGORIES.join(', ')}.`,
        },
        {
          role: 'user',
          content: `Occupation: ${body.occupation}`,
        },
      ],
      temperature: 0.7,
      max_tokens: 400,
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(raw) as {
      suggestions?: { description: string; category: string }[];
    };

    const suggestions = (parsed.suggestions ?? [])
      .slice(0, 3)
      .map((s) => ({
        description: s.description,
        category: VALID_CATEGORIES.includes(s.category) ? s.category : 'other',
      }));

    return NextResponse.json({ success: true, data: suggestions });
  } catch {
    return NextResponse.json({
      success: false,
      data: [],
      message: 'Suggestions could not be loaded at this time. You can continue without them.',
    });
  }
}
