import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { activityLogService, eventsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import {
  ACTIVITY_ACTIONS,
  type Event,
  type UpdateEventInput,
} from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Event>>> {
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
  const { data, error } = await eventsService.getEvent(supabase, id);

  if (error || !data)
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Not found",
      },
      { status: 404 },
    );
  return NextResponse.json({ data, success: true });
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Event>>> {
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

  const { data: existing, error: fetchError } = await eventsService.getEvent(
    supabase,
    id,
  );
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (!(await isEventOrganizer(user.id, existing))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const body = (await request.json()) as UpdateEventInput;

  if (body.attendeeCap !== undefined && body.attendeeCap !== null) {
    // Cannot reduce cap below current attendee count
    const { count: currentCount } = await supabase
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id);

    if (body.attendeeCap < (currentCount ?? 0)) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: `Attendee cap cannot be set below the current attendee count (${currentCount ?? 0}).`,
        },
        { status: 422 },
      );
    }

    // Cannot reduce cap below the existing cap
    if (
      existing.attendeeCap !== null &&
      body.attendeeCap < existing.attendeeCap
    ) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: `Attendee cap cannot be decreased. Current cap is ${existing.attendeeCap}.`,
        },
        { status: 422 },
      );
    }
  }

  const { data, error } = await eventsService.updateEvent(supabase, id, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Update failed",
      },
      { status: 500 },
    );

  await activityLogService.logActivity(supabase, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_UPDATED,
    metadata: { changedFields: Object.keys(body) },
  });

  return NextResponse.json({ data, success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<null>>> {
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

  const { data: existing, error: fetchError } = await eventsService.getEvent(
    supabase,
    id,
  );
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (!(await isEventOrganizer(user.id, existing))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  // Snapshot the deletion to the activity log BEFORE the cascade fires, // once the row is gone, the FK cascade would wipe its own log entries too.
  await activityLogService.logActivity(supabase, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_DELETED,
    metadata: { eventName: existing.name },
  });

  const { error } = await eventsService.deleteEvent(supabase, id);

  if (error)
    return NextResponse.json(
      { data: null, success: false, message: error },
      { status: 500 },
    );
  return NextResponse.json({ data: null, success: true });
}
