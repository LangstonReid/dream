import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { activityLogService, eventsService } from "@/lib/services";
import {
  activateEventFromIntent,
  verifyIntentForEvent,
} from "@/lib/services/event-activation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { DbEvent } from "@/types/database";
import { ACTIVITY_ACTIONS, type Event, toEvent } from "@/types/entities";

/**
 * Activate an event after payment. The client sends the Stripe intent id it
 * just confirmed; the server verifies that intent with Stripe before changing
 * anything. Ownership alone is not enough: an organizer cannot activate their
 * own unpaid event. The Stripe webhook does the same check independently.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse<ApiResponse<Event>>> {
  const supabase = createClient(cookies());
  const { id } = await params;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  let intentId: string | undefined;
  try {
    intentId = ((await request.json()) as { intentId?: string }).intentId;
  } catch {
    intentId = undefined;
  }
  if (!intentId) {
    return NextResponse.json(
      { data: null, success: false, message: "intentId is required" },
      { status: 400 },
    );
  }

  const { data: event, error: fetchError } = await eventsService.getEvent(
    supabase,
    id,
  );
  if (fetchError || !event) {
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

  const check = await verifyIntentForEvent(intentId, id);
  if (!check.ok) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: `Payment not confirmed: ${check.reason}`,
      },
      { status: 402 },
    );
  }

  const admin = createAdminClient();
  const { data, error } = await activateEventFromIntent(admin, id, check);
  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error?.message ?? "Activation failed",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(admin, {
    eventId: id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_ACTIVATED,
    metadata: { source: "client_confirmed", intentId, kind: check.kind },
  });

  return NextResponse.json({ data: toEvent(data as DbEvent), success: true });
}
