import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  activityLogService,
  eventsService,
  matchesService,
} from '@/lib/services';
import { getReceiverAttendeeId } from '@/lib/services/matches.service';
import {
  MATCH_NOTIFICATION_RATE_LIMIT_MS,
  MATCH_STATE_MESSAGES,
} from '@/lib/services/match-state-machine';
import { orchestrateMatchEmail } from '@/lib/services/match-emails.service';
import { sendMatchNotificationEmail } from '@/lib/email/send-match-notification';
import type { ApiResponse } from '@/types';
import type { Match } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string; matchId: string }>;
}

export async function POST(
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

  // Authorize: caller must be event organizer or super_admin.
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from('users_profiles')
      .select('user_role, name, email')
      .eq('id', user.id)
      .single<{ user_role: string; name: string | null; email: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === 'super_admin';

  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: 'Event not found' },
      { status: 404 },
    );
  }
  if (event.organizerId !== user.id && !isSuperAdmin) {
    return NextResponse.json(
      { data: null, success: false, message: 'Forbidden' },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  // Fetch the match
  const { data: match, error: matchError } = await matchesService.getMatch(admin, matchId);
  if (matchError || !match) {
    return NextResponse.json(
      { data: null, success: false, message: 'Match not found' },
      { status: 404 },
    );
  }
  if (match.eventId !== eventId) {
    return NextResponse.json(
      { data: null, success: false, message: 'Match not found' },
      { status: 404 },
    );
  }

  // Only pending or notified matches can be (re-)notified
  if (match.status !== 'pending' && match.status !== 'notified') {
    return NextResponse.json(
      { data: null, success: false, message: MATCH_STATE_MESSAGES.invalidTransition },
      { status: 400 },
    );
  }

  // Rate-limit guard: at most one *successful* match_notification email per
  // match per 24h. Failed attempts do NOT reserve the slot — they should be
  // resendable immediately so an admin can retry without waiting.
  const rateLimitCutoff = new Date(
    Date.now() - MATCH_NOTIFICATION_RATE_LIMIT_MS,
  ).toISOString();
  const { data: recentEmails } = await admin
    .from('email_log')
    .select('sent_at')
    .eq('match_id', matchId)
    .eq('email_type', 'match_notification')
    .eq('status', 'sent')
    .gte('sent_at', rateLimitCutoff)
    .order('sent_at', { ascending: false })
    .limit(1);

  if (recentEmails && recentEmails.length > 0) {
    return NextResponse.json(
      { data: null, success: false, message: MATCH_STATE_MESSAGES.rateLimited },
      { status: 429 },
    );
  }

  // Resolve the receiver attendee
  const receiverAttendeeId = getReceiverAttendeeId(match);
  if (!receiverAttendeeId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: 'Match has no receiver — it may be a legacy user-based match.',
      },
      { status: 422 },
    );
  }

  const { data: receiver, error: receiverError } = await admin
    .from('event_attendees')
    .select('id, name, email, token')
    .eq('id', receiverAttendeeId)
    .single<{ id: string; name: string; email: string; token: string }>();

  if (receiverError || !receiver) {
    return NextResponse.json(
      { data: null, success: false, message: 'Receiver attendee not found' },
      { status: 404 },
    );
  }

  const organizerName =
    profileResult.data?.name ??
    profileResult.data?.email ??
    'The Organizer';

  // Send the email through the orchestrator. Dedup on prior successful sends
  // is intrinsic to the helper. Failures get logged with status='failed' so the
  // admin UI can surface a "Resend" button — we then abort the state transition
  // so the match stays where it is and can be retried.
  const orchestrated = await orchestrateMatchEmail(admin, {
    userId: user.id,
    matchId,
    emailType: 'match_notification',
    send: () =>
      sendMatchNotificationEmail({
        to: receiver.email,
        name: receiver.name,
        eventName: event.name,
        eventId,
        token: receiver.token,
        organizerName,
      }),
  });

  if (!orchestrated.success) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          orchestrated.error ??
          'Notification could not be sent. The failure has been logged — please try Resend.',
      },
      { status: 502 },
    );
  }

  // Transition state — works for pending → notified and notified → notified (re-notify)
  const isRenotify = match.status === 'notified';
  const { data: updated, error: transitionError } =
    await matchesService.transitionStatus(admin, matchId, 'notified');

  if (transitionError || !updated) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: transitionError ?? 'Failed to update match status.',
      },
      { status: 500 },
    );
  }

  // Audit log (best-effort, non-blocking)
  await activityLogService.logActivity(admin, {
    eventId,
    userId: user.id,
    action: 'match.notified',
    metadata: { matchId, receiverAttendeeId, isRenotify },
  });

  return NextResponse.json({
    data: updated,
    success: true,
    message: isRenotify
      ? MATCH_STATE_MESSAGES.notificationResent
      : MATCH_STATE_MESSAGES.notificationSent,
  });
}
