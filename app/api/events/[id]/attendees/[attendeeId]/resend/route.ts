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
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Attendee } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string; attendeeId: string }>;
}

export async function POST(
  _request: NextRequest,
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

  const { id: eventId, attendeeId } = await params;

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

  // Generate new token + update expiry (invalidates previous link)
  const { data: attendee, error: resendError } =
    await attendeesService.resendInvite(supabase, attendeeId, eventId);

  if (resendError || !attendee) {
    const status = resendError?.includes("already completed") ? 422 : 500;
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: resendError ?? "Failed to resend invitation.",
      },
      { status },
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

  // Activity log: invite resent (best-effort)
  await activityLogService.logActivity(supabase, {
    eventId,
    userId: user.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_INVITE_RESENT,
    metadata: { attendeeId: attendee.id, email: attendee.email },
  });

  // Send + log via the orchestrator
  const emailResult = await orchestrateEmailSend(supabase, {
    userId: user.id,
    attendeeId: attendee.id,
    emailType: "attendee_invitation",
    send: () =>
      sendInviteEmail({
        to: attendee.email,
        firstName: attendee.name.split(/\s+/)[0] ?? attendee.name,
        eventName: event.name,
        eventId,
        token: attendee.token,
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
    message: `Invitation email resent successfully. A new link has been sent to ${attendee.email}.`,
  });
}
