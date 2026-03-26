import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { attendeesService, eventsService, emailLogService } from '@/lib/services';
import { sendInviteEmail } from '@/lib/email/send-invite';
import type { ApiResponse } from '@/types';
import type { Attendee } from '@/types/entities';

interface RouteParams {
  params: Promise<{ id: string; attendeeId: string }>;
}

export async function POST(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse<Attendee>>> {
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: 'Unauthorized' },
      { status: 401 }
    );
  }

  const { id: eventId, attendeeId } = await params;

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

  // Generate new token + update expiry (invalidates previous link)
  const { data: attendee, error: resendError } = await attendeesService.resendInvite(
    supabase,
    attendeeId,
    eventId
  );

  if (resendError || !attendee) {
    const status = resendError?.includes('already completed') ? 422 : 500;
    return NextResponse.json(
      { data: null, success: false, message: resendError ?? 'Failed to resend invitation.' },
      { status }
    );
  }

  // Fetch organizer profile for email
  const { data: organizerProfile } = await supabase
    .from('users_profiles')
    .select('name, email')
    .eq('id', user.id)
    .single();

  const organizerName = organizerProfile?.name ?? organizerProfile?.email ?? 'The Organizer';
  const organizerEmail = organizerProfile?.email ?? user.email ?? '';

  // Send new invitation email
  const emailResult = await sendInviteEmail({
    to: attendee.email,
    name: attendee.name,
    eventName: event.name,
    eventId,
    token: attendee.token,
    organizerName,
    organizerEmail,
  });

  // Log the email attempt
  await emailLogService.logEmail(supabase, {
    userId: user.id,
    emailType: 'attendee_invitation',
    status: emailResult.success ? 'sent' : 'failed',
  });

  if (!emailResult.success) {
    return NextResponse.json(
      {
        data: attendee,
        success: true,
        message: 'Attendee added, but the invitation email could not be sent. Please use the Resend option to try again.',
      },
      { status: 207 }
    );
  }

  return NextResponse.json({
    data: attendee,
    success: true,
    message: `Invitation email resent successfully. A new link has been sent to ${attendee.email}.`,
  });
}
