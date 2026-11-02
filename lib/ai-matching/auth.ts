import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { eventsService } from "@/lib/services/events.service";
import type { Event } from "@/types/entities";

type MatchingAuthorization =
  | { ok: true; user: User; event: Event; isSuperAdmin: boolean }
  | { ok: false; status: 401 | 403 | 404; message: string };

export async function authorizeMatchingManager(
  supabase: SupabaseClient,
  eventId: string,
): Promise<MatchingAuthorization> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, status: 401, message: "Unauthorized" };

  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role")
      .eq("id", user.id)
      .single<{ user_role: string }>(),
  ]);
  if (!eventResult.data) {
    return { ok: false, status: 404, message: "Event not found" };
  }
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, eventResult.data))) {
    return { ok: false, status: 403, message: "Forbidden" };
  }
  return { ok: true, user, event: eventResult.data, isSuperAdmin };
}
