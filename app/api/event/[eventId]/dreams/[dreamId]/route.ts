import { type NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ eventId: string; dreamId: string }>;
}

/**
 * Token-authed delete of an attendee's own Dream.
 *
 * Cascade behavior:
 *   1. The `matches.dream_id` FK is `ON DELETE SET NULL`, so any match
 *      referencing this dream automatically loses the link.
 *   2. We pre-fetch the affected match ids, then mark those matches with
 *      status='deleted' so the organizer's Past Matches view treats them as
 *      stale and the re-notify path won't fire on them.
 *   3. An `activity_log` row is written for organizer audit visibility.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ deleted: true }>>> {
  const { eventId, dreamId } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.json(
      { data: null, success: false, message: "Token required." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: attendee } = await admin
    .from("event_attendees")
    .select("id")
    .eq("event_id", eventId)
    .eq("token", token)
    .single<{ id: string }>();

  if (!attendee) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Verify the dream belongs to this attendee in this event.
  const { data: dream } = await admin
    .from("dreams")
    .select("id, attendee_id, event_id")
    .eq("id", dreamId)
    .single<{ id: string; attendee_id: string | null; event_id: string }>();

  if (
    !dream ||
    dream.event_id !== eventId ||
    dream.attendee_id !== attendee.id
  ) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found." },
      { status: 404 },
    );
  }

  // Capture matches that will lose their dream reference so we can flip
  // their status after the FK cascade fires.
  const { data: affectedMatches } = await admin
    .from("matches")
    .select("id")
    .eq("event_id", eventId)
    .eq("dream_id", dreamId)
    .neq("status", "deleted")
    .returns<Array<{ id: string }>>();

  const { error: deleteError } = await admin
    .from("dreams")
    .delete()
    .eq("id", dreamId);

  if (deleteError) {
    return NextResponse.json(
      { data: null, success: false, message: deleteError.message },
      { status: 500 },
    );
  }

  if (affectedMatches && affectedMatches.length > 0) {
    const ids = affectedMatches.map((m) => m.id);
    await admin.from("matches").update({ status: "deleted" }).in("id", ids);
  }

  await admin.from("activity_log").insert({
    event_id: eventId,
    attendee_id: attendee.id,
    action: "attendee.dream_deleted",
    metadata: {
      dreamId,
      affectedMatchIds: (affectedMatches ?? []).map((m) => m.id),
    },
  });

  return NextResponse.json({ data: { deleted: true }, success: true });
}
