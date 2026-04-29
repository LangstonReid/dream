import { type NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ eventId: string; giveId: string }>;
}

/**
 * Token-authed delete of an attendee's own Give.
 *
 * Mirrors the Dreams delete cascade: SET NULL on `matches.give_id` happens
 * automatically; we then mark any non-deleted matches that referenced this
 * give as `status='deleted'` so the organizer surfaces them as stale.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ deleted: true }>>> {
  const { eventId, giveId } = await params;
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

  const { data: give } = await admin
    .from("gives")
    .select("id, attendee_id, event_id")
    .eq("id", giveId)
    .single<{ id: string; attendee_id: string | null; event_id: string }>();

  if (!give || give.event_id !== eventId || give.attendee_id !== attendee.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found." },
      { status: 404 },
    );
  }

  const { data: affectedMatches } = await admin
    .from("matches")
    .select("id")
    .eq("event_id", eventId)
    .eq("give_id", giveId)
    .neq("status", "deleted")
    .returns<Array<{ id: string }>>();

  const { error: deleteError } = await admin
    .from("gives")
    .delete()
    .eq("id", giveId);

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
    action: "attendee.give_deleted",
    metadata: {
      giveId,
      affectedMatchIds: (affectedMatches ?? []).map((m) => m.id),
    },
  });

  return NextResponse.json({ data: { deleted: true }, success: true });
}
