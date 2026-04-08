import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { activityLogService, eventsService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Event } from "@/types/entities";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse<ApiResponse<Event>>> {
  const supabase = createClient(cookies());
  const { id } = await params;

  // Ensure user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Unauthorized",
      },
      { status: 401 },
    );
  }

  // Fetch the event and verify ownership
  const { data: event, error: fetchError } = await eventsService.getEvent(
    supabase,
    id,
  );
  if (fetchError || !event) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: fetchError ?? "Event not found",
      },
      { status: 404 },
    );
  }

  if (event.organizerId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const { data, error } = await eventsService.activateEvent(supabase, id);
  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Activation failed",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_ACTIVATED,
    metadata: { source: "manual" },
  });

  return NextResponse.json({ data, success: true });
}
