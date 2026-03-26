import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { attendeesService, eventsService, emailLogService } from '@/lib/services';
import { sendInviteEmail } from '@/lib/email/send-invite';
import type { ApiResponse } from '@/types';

interface BulkResult {
  added: number;
  skipped: number;
  total: number;
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<BulkResult>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 }
    );
  }

  const { id: eventId } = await params;

  // Verify event exists and caller is the organizer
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

  const body = (await request.json()) as { attendees: { name: string; email: string }[] };

  if (!Array.isArray(body.attendees) || body.attendees.length === 0) {
    return NextResponse.json(
      { data: null, success: false, message: 'No attendees provided.' },
      { status: 400 }
    );
  }

  if (body.attendees.length > 200) {
    return NextResponse.json(
      { data: null, success: false, message: 'Maximum 200 attendees per bulk invite.' },
      { status: 400 }
    );
  }

  // Deduplicate input by email (case-insensitive)
  const seen = new Set<string>();
  const deduped = body.attendees.filter(({ email }) => {
    const key = email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Fetch organizer profile once
  const { data: organizerProfile } = await supabase
    .from('users_profiles')
    .select('name, email')
    .eq('id', user.id)
    .single();

  const organizerName = organizerProfile?.name ?? organizerProfile?.email ?? 'The Organizer';
  const organizerEmail = organizerProfile?.email ?? user.email ?? '';

  // Insert all attendees — collect results
  let added = 0;
  let skipped = 0;
  const insertedAttendees: { email: string; name: string; token: string }[] = [];

  for (const { name, email } of deduped) {
    const { data: attendee, error } = await attendeesService.addAttendee(supabase, {
      eventId,
      tenantId: event.tenantId,
      name,
      email,
    });

    if (error) {
      // Duplicate email per event → skip silently
      if (error.includes('event_attendees_unique_email_per_event') || error.includes('23505')) {
        skipped++;
      }
      // Other errors — skip but count as skipped
      else {
        skipped++;
      }
    } else if (attendee) {
      added++;
      insertedAttendees.push({ email: attendee.email, name: attendee.name, token: attendee.token });
    }
  }

  // Fire emails in background — do not await, return response immediately
  void Promise.allSettled(
    insertedAttendees.map((attendee) =>
      sendInviteEmail({
        to: attendee.email,
        name: attendee.name,
        eventName: event.name,
        eventId,
        token: attendee.token,
        organizerName,
        organizerEmail,
      }).then((result) =>
        emailLogService.logEmail(supabase, {
          userId: user.id,
          emailType: 'attendee_invitation',
          status: result.success ? 'sent' : 'failed',
        })
      )
    )
  );

  return NextResponse.json({
    data: { added, skipped, total: deduped.length },
    success: true,
    message: `${added} invite${added !== 1 ? 's' : ''} sent${skipped > 0 ? `, ${skipped} skipped` : ''}.`,
  });
}
