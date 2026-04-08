import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { activityLogService, eventsService, matchesService } from '@/lib/services';
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from '@/lib/services/matches.service';
import {
  MATCH_STATE_MESSAGES,
} from '@/lib/services/match-state-machine';
import { orchestrateEmailSend } from '@/lib/services/match-emails.service';
import { sendMatchDeletedEmail } from '@/lib/email/send-match-deleted';
import type { ApiResponse } from '@/types';
import type { Event, Match, MatchStatus } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

type AuthResult =
  | { ok: false; error: string; status: 401 | 403 | 404 }
  | { ok: true; admin: SupabaseClient; event: Event; match: Match };

async function authorizeOrganizerOrSuperAdmin(
  supabase: ReturnType<typeof createClient>,
  eventId: string,
  matchId: string,
  userId: string,
): Promise<AuthResult> {
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from('users_profiles')
      .select('user_role')
      .eq('id', userId)
      .single<{ user_role: string }>(),
  ]);

  const event = eventResult.data;
  if (eventResult.error || !event) {
    return { ok: false, error: 'Event not found', status: 404 };
  }

  const isSuperAdmin = profileResult.data?.user_role === 'super_admin';
  if (event.organizerId !== userId && !isSuperAdmin) {
    return { ok: false, error: 'Forbidden', status: 403 };
  }

  // Use the admin client for the match read so super_admin cross-tenant works.
  const admin = createAdminClient();
  const { data: match, error: matchError } = await matchesService.getMatch(admin, matchId);
  if (matchError || !match) return { ok: false, error: 'Match not found', status: 404 };
  if (match.eventId !== eventId) return { ok: false, error: 'Match not found', status: 404 };

  return { ok: true, admin, event, match };
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 },
    );
  }

  const { id: eventId, matchId } = await params;
  const auth = await authorizeOrganizerOrSuperAdmin(supabase, eventId, matchId, user.id);
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status },
    );
  }

  const { status } = (await request.json()) as { status?: MatchStatus };
  // Only `deleted` is allowed via PATCH on this route. All other transitions go
  // through dedicated endpoints (notify, attendee respond) so the state machine
  // always has a single owner per transition.
  if (status !== 'deleted') {
    return NextResponse.json(
      { data: null, success: false, message: MATCH_STATE_MESSAGES.invalidTransition },
      { status: 400 },
    );
  }

  const fromStatus = auth.match.status;
  const { data, error } = await matchesService.transitionStatus(auth.admin, matchId, 'deleted');
  if (error || !data) {
    const httpStatus = error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Update failed' },
      { status: httpStatus },
    );
  }

  await activityLogService.logActivity(auth.admin, {
    eventId,
    userId: user.id,
    action: 'match.deleted',
    metadata: { matchId, fromStatus },
  });

  return NextResponse.json({
    data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchDeleted,
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Match>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 },
    );
  }

  const { id: eventId, matchId } = await params;
  const auth = await authorizeOrganizerOrSuperAdmin(supabase, eventId, matchId, user.id);
  if (!auth.ok) {
    return NextResponse.json(
      { data: null, success: false, message: auth.error },
      { status: auth.status },
    );
  }

  const fromStatus = auth.match.status;
  const { data, error } = await matchesService.transitionStatus(auth.admin, matchId, 'deleted');
  if (error || !data) {
    const httpStatus = error === MATCH_STATE_MESSAGES.invalidTransition ? 400 : 500;
    return NextResponse.json(
      { data: null, success: false, message: error ?? 'Delete failed' },
      { status: httpStatus },
    );
  }

  await activityLogService.logActivity(auth.admin, {
    eventId,
    userId: user.id,
    action: 'match.deleted',
    metadata: { matchId, fromStatus },
  });

  return NextResponse.json({
    data,
    success: true,
    message: MATCH_STATE_MESSAGES.matchDeleted,
  });
}
