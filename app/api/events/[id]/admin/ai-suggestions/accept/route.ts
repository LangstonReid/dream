import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { activityLogService, eventsService, matchesService, matchSuggestionsService } from '@/lib/services';
import { MATCH_STATE_MESSAGES } from '@/lib/services/match-state-machine';
import type { ApiResponse } from '@/types';
import { ACTIVITY_ACTIONS, type Match } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface AcceptBody {
  attendeeAId: string;
  attendeeBId: string;
  reasoning?: string;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ data: null, success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id: eventId } = await params;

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

  if (event.status === 'archived') {
    return NextResponse.json(
      { data: null, success: false, message: MATCH_STATE_MESSAGES.archiveBlocked },
      { status: 422 },
    );
  }

  const body = (await request.json()) as Partial<AcceptBody>;

  if (!body.attendeeAId || !body.attendeeBId) {
    return NextResponse.json(
      { data: null, success: false, message: 'attendeeAId and attendeeBId are required' },
      { status: 400 },
    );
  }

  // Create the match record with status 'pending'
  const { data: match, error: matchError } = await matchesService.createAttendeeMatch(supabase, {
    eventId,
    tenantId: event.tenantId,
    attendeeAId: body.attendeeAId,
    attendeeBId: body.attendeeBId,
    direction: 'a_gives_b',
  });

  if (matchError || !match) {
    return NextResponse.json(
      { data: null, success: false, message: matchError ?? 'Match could not be created. Please try again.' },
      { status: 500 },
    );
  }

  // Log the suggestion as approved in match_suggestions
  await matchSuggestionsService.createSuggestion(supabase, {
    eventId,
    attendeeAId: body.attendeeAId,
    attendeeBId: body.attendeeBId,
    reasoning: body.reasoning,
  }).then((res) => {
    // Update to approved status
    if (res.data) {
      return matchSuggestionsService.updateSuggestionStatus(supabase, res.data.id, 'approved');
    }
  }).catch(() => {
    // Non-blocking — match was already created
  });

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.MATCH_AI_ACCEPTED,
    metadata: {
      matchId: match.id,
      attendeeAId: body.attendeeAId,
      attendeeBId: body.attendeeBId,
    },
  });

  return NextResponse.json({ data: match, success: true }, { status: 201 });
}
