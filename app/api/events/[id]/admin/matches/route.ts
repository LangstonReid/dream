import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { eventsService, matchesService } from '@/lib/services';
import type { ApiResponse } from '@/types';
import type { Match } from '@/types/entities';
import type { DbAttendee, DbMatch } from '@/types/database';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 }
    );
  }

  const { id: eventId } = await params;

  const { data: event, error: eventError } = await eventsService.getEvent(supabase, eventId);
  if (eventError || !event) {
    return NextResponse.json(
      { data: null, success: false, message: 'Event not found' },
      { status: 404 }
    );
  }
  if (event.organizerId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: 'Forbidden' },
      { status: 403 }
    );
  }

  const body = (await request.json()) as {
    attendeeAId: string;
    attendeeBId: string;
    direction: string;
  };

  if (!body.attendeeAId || !body.attendeeBId || !body.direction) {
    return NextResponse.json(
      { data: null, success: false, message: 'attendeeAId, attendeeBId and direction are required' },
      { status: 400 }
    );
  }

  if (body.attendeeAId === body.attendeeBId) {
    return NextResponse.json(
      { data: null, success: false, message: 'Giver and Receiver must be different attendees.' },
      { status: 400 }
    );
  }

  // Validate both attendees belong to this event
  const { data: attendeeRows } = await supabase
    .from('event_attendees')
    .select('id')
    .eq('event_id', eventId)
    .in('id', [body.attendeeAId, body.attendeeBId])
    .returns<Pick<DbAttendee, 'id'>[]>();

  if (!attendeeRows || attendeeRows.length < 2) {
    return NextResponse.json(
      { data: null, success: false, message: 'One or both attendees not found in this event.' },
      { status: 400 }
    );
  }

  // Duplicate check: same pair (either order), non-deleted
  const { data: existingMatches } = await supabase
    .from('matches')
    .select('id')
    .eq('event_id', eventId)
    .neq('status', 'deleted')
    .or(
      `and(attendee_a_id.eq.${body.attendeeAId},attendee_b_id.eq.${body.attendeeBId}),` +
      `and(attendee_a_id.eq.${body.attendeeBId},attendee_b_id.eq.${body.attendeeAId})`
    )
    .returns<Pick<DbMatch, 'id'>[]>();

  if (existingMatches && existingMatches.length > 0) {
    return NextResponse.json(
      { data: null, success: false, message: 'A match between these attendees already exists.' },
      { status: 409 }
    );
  }

  const { data, error } = await matchesService.createAttendeeMatch(supabase, {
    eventId,
    tenantId: event.tenantId,
    attendeeAId: body.attendeeAId,
    attendeeBId: body.attendeeBId,
    direction: body.direction as 'a_gives_b' | 'b_gives_a',
  });

  if (error || !data) {
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Failed to create match.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ data, success: true }, { status: 201 });
}
