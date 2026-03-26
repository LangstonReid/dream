import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

import { createAdminClient } from '@/lib/supabase/admin';
import type { DbAttendee } from '@/types/database';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
  const supabase = createAdminClient();

  const body = await req.json().catch(() => null);
  if (!body?.token) {
    return NextResponse.json({ success: false, message: 'Missing token.' }, { status: 400 });
  }

  // Validate token
  const { data: attendee } = await supabase
    .from('event_attendees')
    .select('id')
    .eq('event_id', eventId)
    .eq('token', body.token)
    .single<Pick<DbAttendee, 'id'>>();

  if (!attendee) {
    return NextResponse.json({ success: false, message: 'Invalid token.' }, { status: 401 });
  }

  const dreams: { description: string; category: string }[] = body.dreams ?? [];
  const gives:  { description: string; category: string }[] = body.gives  ?? [];

  const allItems = [
    ...dreams.map((d, i) => `Dream ${i + 1}: "${d.description}" (category: ${d.category})`),
    ...gives.map((g, i)  => `Give ${i + 1}: "${g.description}" (category: ${g.category})`),
  ];

  if (allItems.length === 0) {
    return NextResponse.json({
      success: true,
      data: { dreamTags: [], giveTags: [] },
    });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant that suggests concise keyword tags for networking profiles. ' +
            'Given a list of Dreams and Gives, return exactly 2-3 short tags per item. ' +
            'Tags should be 1-3 words, lowercase, relevant keywords that improve match accuracy. ' +
            'Return JSON with keys "dreamTags" (array of string arrays) and "giveTags" (array of string arrays).',
        },
        {
          role: 'user',
          content: `Generate tags for these items:\n${allItems.join('\n')}\n\nReturn JSON: { "dreamTags": [["tag1","tag2"], ...], "giveTags": [["tag1","tag2"], ...] }`,
        },
      ],
      temperature: 0.3,
      max_tokens: 500,
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(raw) as { dreamTags?: string[][]; giveTags?: string[][] };

    return NextResponse.json({
      success: true,
      data: {
        dreamTags: parsed.dreamTags ?? dreams.map(() => []),
        giveTags:  parsed.giveTags  ?? gives.map(() => []),
      },
    });
  } catch {
    // Non-blocking — return empty arrays if AI fails
    return NextResponse.json({
      success: true,
      data: {
        dreamTags: dreams.map(() => []),
        giveTags:  gives.map(() => []),
      },
    });
  }
}
