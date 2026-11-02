import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { dashboardPathForRole } from "@/lib/home-route";
import { eventsService } from "@/lib/services/events.service";
import { createClient } from "@/lib/supabase/server";
import type { Event } from "@/types/entities";
import { getOrganizationId } from "./event-access";
import { requirePerson } from "./person";

/**
 * The four guards every API route starts with (CLAUDE.md, Security defaults).
 * Each returns either `{ ok: true, ... }` or `{ ok: false, response }` with
 * the HTTP response to send, so a route body is:
 *
 *   const auth = await requireOrganizer(eventId);
 *   if (!auth.ok) return auth.response;
 */

type Denied = { ok: false; response: NextResponse };

function deny(status: number, message: string): Denied {
  return {
    ok: false,
    response: NextResponse.json(
      { data: null, success: false, message },
      { status },
    ),
  };
}

export { requirePerson };

export type OrganizerAuth =
  | { ok: true; userId: string; event: Event; isSuperAdmin: boolean }
  | Denied;

/** Signed-in organizer of this event, or a super admin. */
export async function requireOrganizer(
  eventId: string,
): Promise<OrganizerAuth> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return deny(401, "Unauthorized");

  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", user.id)
      .maybeSingle<{ user_role: string }>(),
  ]);
  if (!eventResult.data) return deny(404, "Event not found");
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, eventResult.data))) {
    return deny(403, "Forbidden");
  }
  return { ok: true, userId: user.id, event: eventResult.data, isSuperAdmin };
}

export type OrganizerAccountAuth =
  | {
      ok: true;
      userId: string;
      email: string;
      organizationId: string | null;
    }
  | Denied;

/**
 * A signed-in organizer acting on their own account: profile, password,
 * devices, billing. Not tied to one event. Attendee-only logins and deleted
 * accounts are refused.
 */
export async function requireOrganizerAccount(): Promise<OrganizerAccountAuth> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return deny(401, "Unauthorized");

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role, is_deleted")
    .eq("id", user.id)
    .maybeSingle<{ user_role: string; is_deleted: boolean | null }>();
  if (
    !profile ||
    profile.is_deleted ||
    dashboardPathForRole(profile.user_role) === null
  ) {
    return deny(403, "Forbidden");
  }
  return {
    ok: true,
    userId: user.id,
    email: user.email ?? "",
    organizationId: await getOrganizationId(user.id),
  };
}

export type SuperAdminAuth = { ok: true; userId: string } | Denied;

export async function requireSuperAdmin(): Promise<SuperAdminAuth> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return deny(401, "Unauthorized");
  const { data } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .maybeSingle<{ user_role: string }>();
  if (data?.user_role !== "super_admin") return deny(403, "Forbidden");
  return { ok: true, userId: user.id };
}

export type CronAuth = { ok: true } | Denied;

/**
 * Vercel sends `Authorization: Bearer ${CRON_SECRET}` on scheduled calls.
 * Without CRON_SECRET the route is open in development and closed in
 * production, never the other way round.
 */
export function requireCronSecret(request: NextRequest): CronAuth {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (secret) {
    if (header !== `Bearer ${secret}`) return deny(401, "Unauthorized");
    return { ok: true };
  }
  if (process.env.NODE_ENV === "production") {
    return deny(500, "CRON_SECRET is not configured.");
  }
  return { ok: true };
}
