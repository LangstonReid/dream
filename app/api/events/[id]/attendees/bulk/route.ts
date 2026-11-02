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
import { ACTIVITY_ACTIONS } from "@/types/entities";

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
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<BulkResult>>> {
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

  const body = (await request.json()) as {
    attendees: { name: string; email: string }[];
  };

  if (!Array.isArray(body.attendees) || body.attendees.length === 0) {
    return NextResponse.json(
      { data: null, success: false, message: "No attendees provided." },
      { status: 400 },
    );
  }

  if (body.attendees.length > 200) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Maximum 200 attendees per bulk invite.",
      },
      { status: 400 },
    );
  }

  // Deduplicate input by email (case-insensitive)
  const seen = new Set<string>();
  let deduped = body.attendees.filter(({ email }) => {
    const key = email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Check attendee cap, trim deduped list to available slots
  let cappedCount = 0; // how many were dropped due to cap
  if (event.attendeeCap !== null) {
    const { count: currentCount } = await supabase
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId);

    const available = event.attendeeCap - (currentCount ?? 0);
    if (available <= 0) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: `This event has reached its attendee cap of ${event.attendeeCap}. Increase the cap in event settings before adding more attendees.`,
        },
        { status: 422 },
      );
    }
    if (deduped.length > available) {
      cappedCount = deduped.length - available;
      deduped = deduped.slice(0, available);
    }
  }

  // Fetch organizer profile once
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

  // Insert all attendees, collect results
  let added = 0;
  let skipped = 0;
  const insertedAttendees: {
    id: string;
    email: string;
    name: string;
    token: string;
  }[] = [];

  for (const { name, email } of deduped) {
    const { data: attendee, error } = await attendeesService.addAttendee(
      supabase,
      {
        eventId,
        tenantId: event.tenantId ?? event.organizerId,
        name,
        email,
      },
    );

    if (error) {
      // Duplicate email per event → skip silently
      if (
        error.includes("event_attendees_unique_email_per_event") ||
        error.includes("23505")
      ) {
        skipped++;
      }
      // Other errors, skip but count as skipped
      else {
        skipped++;
      }
    } else if (attendee) {
      added++;
      insertedAttendees.push({
        id: attendee.id,
        email: attendee.email,
        name: attendee.name,
        token: attendee.token,
      });
    }
  }

  // Activity log: one rollup row for the bulk operation
  if (added > 0 || skipped > 0) {
    await activityLogService.logActivity(supabase, {
      eventId,
      userId: user.id,
      action: ACTIVITY_ACTIONS.ATTENDEES_BULK_INVITED,
      metadata: {
        total: deduped.length,
        added,
        skipped,
        cappedCount,
      },
    });
  }

  // Fire emails in background through the orchestrator (which auto-logs).
  // We do not await, the response returns immediately and emails settle async.
  void Promise.allSettled(
    insertedAttendees.map((attendee) =>
      orchestrateEmailSend(supabase, {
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
      }),
    ),
  );

  const cappedNote =
    cappedCount > 0 ? ` ${cappedCount} not invited, event cap reached.` : "";

  return NextResponse.json({
    data: { added, skipped, total: deduped.length },
    success: true,
    message: `${added} invite${added !== 1 ? "s" : ""} sent${skipped > 0 ? `, ${skipped} skipped` : ""}.${cappedNote}`,
  });
}
