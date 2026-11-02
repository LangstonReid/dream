import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import { SENT_STATUSES } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export interface EventStats {
  invitesSent: number;
  matchesCreated: number;
  contactReveals: number;
  acceptances: number;
  pendingSuggestions: number;
  /** Recap: how many Dreams the event's attendees have submitted in total. */
  dreamsSubmitted: number;
  /** Recap: how many Gives the event's attendees are offering in total. */
  givesOffered: number;
  /** Recap: matches that both parties engaged with (accepted or unlocked).
   *  Distinct from matchesCreated, which counts every pairing the organizer
   *  set up regardless of whether it stuck. */
  connectionsMade: number;
  /** Recap: attendee-initiated contact copy events. Each row is one time an
   *  attendee hit the copy-email button on an unlocked match card. */
  contactsUnlocked: number;
}

/**
 * Per-event analytics. Splits into two groups:
 *
 * Organizer operational:
 *   - invitesSent         = email_log with email_type='attendee_invitation', status='sent'
 *   - matchesCreated      = matches.event_id = X AND status != 'deleted'
 *   - contactReveals      = matches.event_id = X AND status = 'unlocked'
 *   - acceptances         = matches.event_id = X AND status IN ('accepted','unlocked')
 *   - pendingSuggestions  = match_suggestions.event_id = X AND status = 'pending_review'
 *
 * Event recap (always-on success summary):
 *   - dreamsSubmitted     = dreams.event_id = X
 *   - givesOffered        = gives.event_id = X
 *   - connectionsMade     = matches.event_id = X AND status IN ('accepted','unlocked')
 *   - contactsUnlocked    = activity_log.event_id = X AND action = 'attendee.contact_copied'
 *
 * Auth: event organizer OR super_admin. Uses the service-role admin client for
 * the actual counts so RLS doesn't matter, the auth gate above is the only
 * check.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<EventStats>>> {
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

  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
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

  const admin = createAdminClient();

  // Resolve attendee ids first, invites are joined via attendee_id, not event_id.
  const { data: attendeeRows } = await admin
    .from("event_attendees")
    .select("id")
    .eq("event_id", eventId)
    .returns<{ id: string }[]>();
  const attendeeIds = (attendeeRows ?? []).map((r) => r.id);

  // Run all counts in parallel. Each uses head=true so no rows are pulled.
  const [
    matchesCreatedRes,
    contactRevealsRes,
    acceptancesRes,
    invitesSentRes,
    pendingSuggestionsRes,
    dreamsRes,
    givesRes,
    contactsUnlockedRes,
  ] = await Promise.all([
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "deleted"),
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "unlocked"),
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .in("status", ["accepted", "unlocked"]),
    attendeeIds.length === 0
      ? Promise.resolve({ count: 0 })
      : admin
          .from("email_log")
          .select("id", { count: "exact", head: true })
          .eq("email_type", "attendee_invitation")
          .in("status", SENT_STATUSES)
          .in("attendee_id", attendeeIds),
    admin
      .from("match_suggestions")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "pending_review"),
    admin
      .from("dreams")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId),
    admin
      .from("gives")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId),
    admin
      .from("activity_log")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("action", "attendee.contact_copied"),
  ]);

  const acceptancesCount = acceptancesRes.count ?? 0;

  const stats: EventStats = {
    invitesSent: invitesSentRes.count ?? 0,
    matchesCreated: matchesCreatedRes.count ?? 0,
    contactReveals: contactRevealsRes.count ?? 0,
    acceptances: acceptancesCount,
    pendingSuggestions: pendingSuggestionsRes.count ?? 0,
    dreamsSubmitted: dreamsRes.count ?? 0,
    givesOffered: givesRes.count ?? 0,
    connectionsMade: acceptancesCount,
    contactsUnlocked: contactsUnlockedRes.count ?? 0,
  };

  return NextResponse.json({ data: stats, success: true });
}
