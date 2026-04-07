import { NextResponse, type NextRequest } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';
import { matchesService } from '@/lib/services';
import { getReceiverAttendeeId } from '@/lib/services/matches.service';
import { MATCH_STATE_MESSAGES } from '@/lib/services/match-state-machine';
import type { ApiResponse } from '@/types';
import type { DbAttendee } from '@/types/database';
import type { Match } from '@/types/entities';

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
}

interface RespondBody {
  token?: string;
  action?: 'accept' | 'decline';
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const { eventId, matchId } = await params;
  const body = (await request.json()) as RespondBody;

  if (!body.token || (body.action !== 'accept' && body.action !== 'decline')) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: 'token and action (accept|decline) are required',
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Token-authenticate the caller
  const { data: attendee } = await admin
    .from('event_attendees')
    .select('*')
    .eq('event_id', eventId)
    .eq('token', body.token)
    .single<DbAttendee>();

  if (!attendee || !attendee.onboarding_completed) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 },
    );
  }

  // Fetch the match
  const { data: match, error: matchError } = await matchesService.getMatch(admin, matchId);
  if (matchError || !match || match.eventId !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: 'Match not found' },
      { status: 404 },
    );
  }

  // Only the receiver can accept or decline
  const receiverAttendeeId = getReceiverAttendeeId(match);
  if (!receiverAttendeeId || receiverAttendeeId !== attendee.id) {
    return NextResponse.json(
      { data: null, success: false, message: 'Forbidden' },
      { status: 403 },
    );
  }

  if (body.action === 'decline') {
    const { data, error } = await matchesService.transitionStatus(admin, matchId, 'declined');
    if (error || !data) {
      const httpStatus = error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
      return NextResponse.json(
        { data: null, success: false, message: error ?? 'Failed to decline match.' },
        { status: httpStatus },
      );
    }
    return NextResponse.json({
      data,
      success: true,
      message: MATCH_STATE_MESSAGES.matchDeclined,
    });
  }

  // accept: notified → accepted → unlocked
  const acceptResult = await matchesService.transitionStatus(admin, matchId, 'accepted');
  if (acceptResult.error || !acceptResult.data) {
    const httpStatus =
      acceptResult.error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: acceptResult.error ?? 'Failed to accept match.',
      },
      { status: httpStatus },
    );
  }

  const unlockResult = await matchesService.transitionStatus(admin, matchId, 'unlocked');
  if (unlockResult.error || !unlockResult.data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: unlockResult.error ?? 'Failed to unlock match.',
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    data: unlockResult.data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchAccepted,
  });
}
