import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventClosed } from "@/lib/copy/event-closed";
import { activityLogService, eventsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Event } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Close an event (FR-EVT-6). Stores status `archived` and stamps `closed_at`.
 * Rejects the call when the event is not currently active (a draft cannot be
 * closed, and a closed event is already closed). Both the event organizer and
 * any super_admin may close. Matches, messages and profiles are not touched
 * (FR-EVT-8).
 *
 * Once closed, the write-blocker checks in:
 *   - POST /api/events/[id]/attendees
 *   - POST /api/events/[id]/attendees/bulk
 *   - POST /api/events/[id]/admin/matches
 *   - POST /api/events/[id]/admin/ai-suggestions/accept
 *   - POST /api/onboarding/[eventId]/complete
 * will refuse new writes against the event with the standard closed message.
 */
export async function POST(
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

  // Authorize: must be event organizer OR super_admin
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, id),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", user.id)
      .single<{ user_role: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";

  if (eventResult.error || !event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  // Only active events can be closed. Draft events should be deleted, and
  // closed events are already where we want them.
  if (event.status !== "active") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          event.status === "archived"
            ? eventClosed.api.alreadyClosed
            : eventClosed.api.onlyActive,
      },
      { status: 400 },
    );
  }

  const { data: closed, error } = await eventsService.closeEvent(supabase, id);
  if (error || !closed) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? eventClosed.toast.failed,
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_CLOSED,
    metadata: { eventName: closed.name },
  });

  return NextResponse.json({
    data: closed,
    success: true,
    message: eventClosed.api.closed,
  });
}
