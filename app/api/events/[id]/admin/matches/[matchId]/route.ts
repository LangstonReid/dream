import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { eventsService, matchesService } from '@/lib/services';
import type { ApiResponse } from '@/types';
import type { Match, MatchStatus } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

async function authorizeOrganizerMatch(
  supabase: ReturnType<typeof createClient>,
  eventId: string,
  matchId: string,
  userId: string
) {
  const { data: event, error: eventError } = await eventsService.getEvent(supabase, eventId);
  if (eventError || !event) return { error: 'Event not found', status: 404 };
  if (event.organizerId !== userId) return { error: 'Forbidden', status: 403 };

  const { data: match, error: matchError } = await matchesService.getMatch(supabase, matchId);
  if (matchError || !match) return { error: 'Match not found', status: 404 };
  if (match.eventId !== eventId) return { error: 'Match not found', status: 404 };

  return { event, match, error: null, status: 200 };
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ data: null, success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id: eventId, matchId } = await params;
  const auth = await authorizeOrganizerMatch(supabase, eventId, matchId, user.id);
  if (auth.error) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status }
    );
  }

  const { status } = (await request.json()) as { status: MatchStatus };
  if (!status) {
    return NextResponse.json(
      { data: null, success: false, message: 'status is required' },
      { status: 400 }
    );
  }

  const { data, error } = await matchesService.updateMatchStatus(supabase, matchId, status);
  if (error || !data) {
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Update failed' },
      { status: 500 }
    );
  }
  return NextResponse.json({ data, success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ data: null, success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id: eventId, matchId } = await params;
  const auth = await authorizeOrganizerMatch(supabase, eventId, matchId, user.id);
  if (auth.error) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status }
    );
  }

  const { data, error } = await matchesService.deleteMatch(supabase, matchId);
  if (error || !data) {
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Delete failed' },
      { status: 500 }
    );
  }
  return NextResponse.json({ data, success: true });
}
