import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { activityLogService, eventsService, matchSuggestionsService } from '@/lib/services';
import type { ApiResponse } from '@/types';
import { ACTIVITY_ACTIONS, type MatchSuggestion } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface DenyBody {
  attendeeAId: string;
  attendeeBId: string;
  reasoning?: string;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchSuggestion>>> {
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

  const body = (await request.json()) as Partial<DenyBody>;

  if (!body.attendeeAId || !body.attendeeBId) {
    return NextResponse.json(
      { data: null, success: false, message: 'attendeeAId and attendeeBId are required' },
      { status: 400 },
    );
  }

  // Create the suggestion as rejected so the pair is never re-surfaced
  const { data, error } = await matchSuggestionsService.createSuggestion(supabase, {
    eventId,
    attendeeAId: body.attendeeAId,
    attendeeBId: body.attendeeBId,
    reasoning: body.reasoning,
  });

  if (error || !data) {
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Failed to log rejection.' },
      { status: 500 },
    );
  }

  // Update status to rejected
  const { data: updated, error: updateError } = await matchSuggestionsService.updateSuggestionStatus(
    supabase,
    data.id,
    'rejected',
  );

  if (updateError || !updated) {
    return NextResponse.json(
      { data: null, success: false, message: updateError ?? 'Failed to update suggestion status.' },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.SUGGESTION_REJECTED,
    metadata: {
      attendeeAId: body.attendeeAId,
      attendeeBId: body.attendeeBId,
    },
  });

  return NextResponse.json({ data: updated, success: true });
}
