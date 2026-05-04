import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { sendFollowupEmail } from "@/lib/email/send-followup";
import { eventsService } from "@/lib/services";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { DbAttendee, DbDream, DbGive, DbMatch } from "@/types/database";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface FollowupResult {
  sent: number;
  skipped: number;
  failed: number;
}

export async function POST(
  _req: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<FollowupResult>>> {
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
  if (event.organizerId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const admin = createAdminClient();

  // Load all notified/accepted/unlocked matches for the event
  const { data: matches } = await admin
    .from("matches")
    .select("*")
    .eq("event_id", eventId)
    .in("status", ["notified", "accepted", "unlocked"])
    .is("followup_sent_at", null)
    .returns<DbMatch[]>();

  if (!matches || matches.length === 0) {
    return NextResponse.json({
      success: true,
      data: { sent: 0, skipped: 0, failed: 0 },
    });
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const match of matches) {
    // We send to both attendees (if present) for each match
    const attendeeIds = [match.attendee_a_id, match.attendee_b_id].filter(
      Boolean,
    ) as string[];

    for (const attendeeId of attendeeIds) {
      const isA = attendeeId === match.attendee_a_id;
      const otherAttendeeId = isA ? match.attendee_b_id : match.attendee_a_id;

      if (!otherAttendeeId) {
        skipped++;
        continue;
      }

      // Fetch attendee details
      const [{ data: attendee }, { data: otherAttendee }] = await Promise.all([
        admin
          .from("event_attendees")
          .select("name, email, token")
          .eq("id", attendeeId)
          .single<Pick<DbAttendee, "name" | "email" | "token">>(),
        admin
          .from("event_attendees")
          .select("name")
          .eq("id", otherAttendeeId)
          .single<Pick<DbAttendee, "name">>(),
      ]);

      if (!attendee || !otherAttendee) {
        skipped++;
        continue;
      }

      // Resolve relevant text: if attendee is giver (direction a_gives_b and is A, or b_gives_a and is B),
      // show the Give; otherwise show the Dream
      const isGiver =
        (match.direction === "a_gives_b" && isA) ||
        (match.direction === "b_gives_a" && !isA);

      let relevantText = "";
      if (isGiver && match.give_id) {
        const { data: give } = await admin
          .from("gives")
          .select("description")
          .eq("id", match.give_id)
          .single<Pick<DbGive, "description">>();
        relevantText = give?.description ?? "";
      } else if (!isGiver && match.dream_id) {
        const { data: dream } = await admin
          .from("dreams")
          .select("description")
          .eq("id", match.dream_id)
          .single<Pick<DbDream, "description">>();
        relevantText = dream?.description ?? "";
      }

      const attendeeFirstName = attendee.name.split(" ")[0] ?? attendee.name;
      const matchFirstName =
        otherAttendee.name.split(" ")[0] ?? otherAttendee.name;

      const result = await orchestrateEmailSend(admin, {
        attendeeId,
        matchId: match.id,
        emailType: "post_event_followup",
        send: () =>
          sendFollowupEmail({
            to: attendee.email,
            attendeeFirstName,
            matchFirstName,
            eventName: event.name,
            matchId: match.id,
            attendeeToken: attendee.token,
            relevantText,
          }),
      });

      if (result.skippedDuplicate) {
        skipped++;
      } else if (result.success) {
        sent++;
        // Stamp followup_sent_at on the match row (only once, whichever attendee triggers first)
        await admin
          .from("matches")
          .update({ followup_sent_at: new Date().toISOString() })
          .eq("id", match.id)
          .is("followup_sent_at", null);
      } else {
        failed++;
      }
    }
  }

  return NextResponse.json({
    success: true,
    data: { sent, skipped, failed },
  });
}
