import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { activityLogService, eventsService } from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { ACTIVITY_ACTIONS, type Event } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * Archive an event, flips status to `archived`. Authoritatively rejects the
 * call when the event is not currently active (you cannot archive a draft, you
 * cannot archive something that is already archived). Both the event organizer
 * and any super_admin may archive.
 *
 * Once archived, the write-blocker checks in:
 *   - POST /api/events/[id]/attendees
 *   - POST /api/events/[id]/attendees/bulk
 *   - POST /api/events/[id]/admin/matches
 *   - POST /api/events/[id]/admin/ai-suggestions/accept
 *   - POST /api/onboarding/[eventId]/complete
 * will refuse new writes against the event with the standard archive error.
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

  // Only active events can be archived. Draft events should be deleted, and
  // archived events are already where we want them.
  if (event.status !== "active") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          event.status === "archived"
            ? "Event is already archived."
            : "Only active events can be archived.",
      },
      { status: 400 },
    );
  }

  const { data: archived, error } = await eventsService.archiveEvent(
    supabase,
    id,
  );
  if (error || !archived) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Failed to archive event.",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(supabase, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_ARCHIVED,
    metadata: { eventName: archived.name },
  });

  return NextResponse.json({
    data: archived,
    success: true,
    message: MATCH_STATE_MESSAGES.eventArchived,
  });
}
