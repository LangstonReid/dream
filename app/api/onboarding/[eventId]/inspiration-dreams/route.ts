import { type NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { DbAttendee } from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const ERROR_MESSAGE =
  "Inspiration Dreams could not be loaded. You can still write your own Give below.";

export async function GET(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  const supabase = createAdminClient();

  // Verify event is active (required for both token and token-less paths)
  const { data: event } = await supabase
    .from("events")
    .select("status")
    .eq("id", eventId)
    .single<{ status: string }>();

  if (!event || event.status !== "active") {
    return NextResponse.json(
      { success: false, data: [], message: "Event not available." },
      { status: 404 },
    );
  }

  // If token provided, resolve the attendee to exclude their own dreams from the list
  let excludeAttendeeId: string | null = null;
  if (token) {
    const { data: attendee } = await supabase
      .from("event_attendees")
      .select("id")
      .eq("event_id", eventId)
      .eq("token", token)
      .single<Pick<DbAttendee, "id">>();

    if (attendee) excludeAttendeeId = attendee.id;
  }

  try {
    let query = supabase
      .from("dreams")
      .select("description")
      .eq("event_id", eventId)
      .limit(5);

    if (excludeAttendeeId) {
      query = query.neq("attendee_id", excludeAttendeeId);
    }

    const { data: dreams, error } =
      await query.returns<{ description: string }[]>();

    if (error) throw error;

    return NextResponse.json({ success: true, data: dreams ?? [] });
  } catch {
    return NextResponse.json({
      success: false,
      data: [],
      message: ERROR_MESSAGE,
    });
  }
}
