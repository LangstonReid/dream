import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';
import type { DbAttendee } from '@/types/database';

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const ERROR_MESSAGE = 'Inspiration Dreams could not be loaded. You can still write your own Give below.';

export async function GET(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');

  if (!token) {
    return NextResponse.json(
      { success: false, data: [], message: 'Missing token.' },
      { status: 400 }
    );
  }

  const supabase = createAdminClient();

  // Validate token → get attendeeId
  const { data: attendee } = await supabase
    .from('event_attendees')
    .select('id')
    .eq('event_id', eventId)
    .eq('token', token)
    .single<Pick<DbAttendee, 'id'>>();

  if (!attendee) {
    return NextResponse.json(
      { success: false, data: [], message: 'Invalid token.' },
      { status: 401 }
    );
  }

  try {
    const { data: dreams, error } = await supabase
      .from('dreams')
      .select('description')
      .eq('event_id', eventId)
      .neq('attendee_id', attendee.id)
      .limit(5)
      .returns<{ description: string }[]>();

    if (error) throw error;

    return NextResponse.json({ success: true, data: dreams ?? [] });
  } catch {
    return NextResponse.json({
      success: false,
      data: [],
      message: ERROR_MESSAGE,
    });
  }
}
