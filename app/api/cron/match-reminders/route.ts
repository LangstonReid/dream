import { NextResponse, type NextRequest } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';
import { getReceiverAttendeeId } from '@/lib/services/matches.service';
import {
  REMINDER_WINDOW_DAYS,
  REMINDER_WINDOW_MS,
  orchestrateMatchEmail,
} from '@/lib/services/match-emails.service';
import { sendMatchReminderEmail } from '@/lib/email/send-match-reminder';
import { toMatch } from '@/types/entities';
import type { DbMatch } from '@/types/database';

/**
 * Cron route — sends one-time reminder emails for any match that has been in
 * `notified` state for at least REMINDER_WINDOW_DAYS without a response.
 *
 * Authenticate by setting a `CRON_SECRET` env var and calling with:
 *   Authorization: Bearer <secret>
 *
 * Schedule via Vercel Cron (vercel.json) or any other scheduler. The
 * orchestrator dedupes per (matchId, 'reminder'), so a match will receive at
 * most one reminder for its lifetime even if this route is called repeatedly.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 },
      );
    }
  } else {
    // Without a configured secret, refuse to run in production. Local dev can
    // omit CRON_SECRET to test, but only if NODE_ENV !== 'production'.
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        {
          success: false,
          message:
            'CRON_SECRET is not configured. Refusing to run in production.',
        },
        { status: 500 },
      );
    }
  }

  const admin = createAdminClient();

  // ── Find candidate matches ────────────────────────────────────────────────
  const cutoff = new Date(Date.now() - REMINDER_WINDOW_MS).toISOString();
  const { data: rows, error } = await admin
    .from('matches')
    .select('*')
    .eq('status', 'notified')
    .lte('notified_at', cutoff)
    .returns<DbMatch[]>();

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }

  const candidates = (rows ?? []).map(toMatch);

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const match of candidates) {
    const receiverAttendeeId = getReceiverAttendeeId(match);
    if (!receiverAttendeeId) {
      skipped++;
      continue;
    }

    const [receiverRes, eventRes] = await Promise.all([
      admin
        .from('event_attendees')
        .select('id, name, email, token')
        .eq('id', receiverAttendeeId)
        .single<{ id: string; name: string; email: string; token: string }>(),
      admin
        .from('events')
        .select('name, organizer_id')
        .eq('id', match.eventId)
        .single<{ name: string; organizer_id: string }>(),
    ]);

    const receiver = receiverRes.data;
    const event = eventRes.data;
    if (!receiver || !event) {
      skipped++;
      continue;
    }

    const daysSinceNotified = match.notifiedAt
      ? Math.max(
          1,
          Math.floor(
            (Date.now() - new Date(match.notifiedAt).getTime()) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : REMINDER_WINDOW_DAYS;

    const result = await orchestrateMatchEmail(admin, {
      userId: event.organizer_id,
      matchId: match.id,
      emailType: 'reminder',
      send: () =>
        sendMatchReminderEmail({
          to: receiver.email,
          recipientName: receiver.name,
          eventName: event.name,
          eventId: match.eventId,
          token: receiver.token,
          daysSinceNotified,
        }),
    });

    if (!result.attempted) {
      skipped++; // dedup hit — already reminded
    } else {
      attempted++;
      if (result.success) sent++;
      else failed++;
    }
  }

  return NextResponse.json({
    success: true,
    summary: {
      candidates: candidates.length,
      attempted,
      sent,
      skipped,
      failed,
      reminderWindowDays: REMINDER_WINDOW_DAYS,
    },
  });
}
