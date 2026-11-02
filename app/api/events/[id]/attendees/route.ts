import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { sendInviteEmail } from "@/lib/email/send-invite";
import { resolveHostName } from "@/lib/organizer/host-name";
import {
  activityLogService,
  attendeesService,
  eventsService,
} from "@/lib/services";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Attendee } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Attendee[]>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;
  const { data, error } = await attendeesService.getAttendeesByEvent(
    supabase,
    id,
  );

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error },
      { status: 500 },
    );
  }
  return NextResponse.json({ data, success: true });
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Attendee>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id: eventId } = await params;

  // Verify event exists and caller is the organizer
  const { data: event, error: eventError } = await eventsService.getEvent(
    supabase,
    eventId,
  );
  if (eventError || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (!(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  if (event.status === "archived") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.archiveBlocked,
      },
      { status: 422 },
    );
  }

  // Fetch organizer profile for email
  const { data: organizerProfile } = await supabase
    .from("users_profiles")
    .select("name, email, host_name")
    .eq("id", user.id)
    .single();

  const organizerName =
    resolveHostName(
      event.hostName,
      organizerProfile?.host_name,
      organizerProfile?.name,
      user.user_metadata?.full_name,
      organizerProfile?.email,
    ) ?? "The Organizer";

  const body = (await request.json()) as { name: string; email: string };

  // Check attendee cap
  if (event.attendeeCap !== null) {
    const { count: currentCount } = await supabase
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId);

    if ((currentCount ?? 0) >= event.attendeeCap) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: `This event has reached its attendee cap of ${event.attendeeCap}. Increase the cap in event settings before adding more attendees.`,
        },
        { status: 422 },
      );
    }
  }

  // Add attendee, service returns unique constraint error on duplicate email
  const { data: attendee, error: insertError } =
    await attendeesService.addAttendee(supabase, {
      eventId,
      tenantId: event.tenantId ?? event.organizerId,
      name: body.name,
      email: body.email,
    });

  if (insertError) {
    if (
      insertError.includes("event_attendees_unique_email_per_event") ||
      insertError.includes("23505")
    ) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "This attendee has already been added to this event.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { data: null, success: false, message: insertError },
      { status: 500 },
    );
  }

  // Activity log: attendee invited (best-effort, non-blocking)
  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_INVITED,
    metadata: {
      attendeeId: attendee!.id,
      name: attendee!.name,
      email: attendee!.email,
    },
  });

  // Send + log invitation email through the orchestrator
  const emailResult = await orchestrateEmailSend(supabase, {
    userId: user.id,
    attendeeId: attendee!.id,
    emailType: "attendee_invitation",
    send: () =>
      sendInviteEmail({
        to: attendee!.email,
        firstName: attendee!.name.split(/\s+/)[0] ?? attendee!.name,
        eventName: event.name,
        eventId,
        token: attendee!.token,
        organizerName,
        senderName: event.senderName ?? organizerName,
        replyTo: event.replyTo ?? organizerProfile?.email ?? null,
        organizerLogoUrl: event.logoUrl,
        organizerAccentColor: event.accentColor,
      }),
  });

  if (!emailResult.success) {
    return NextResponse.json(
      {
        data: attendee,
        success: true,
        message:
          "Attendee added, but the invitation email could not be sent. Please use the Resend option to try again.",
      },
      { status: 207 },
    );
  }

  return NextResponse.json({
    data: attendee,
    success: true,
    message:
      "Attendee added successfully. An invitation email has been sent to their registered email address.",
  });
}
