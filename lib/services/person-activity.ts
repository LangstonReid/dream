import type { SupabaseClient } from "@supabase/supabase-js";

import type { ActivityKind } from "@/lib/auth/person";

/**
 * Write a row to the person's own history ("How you got here" on Home) for
 * an event_attendees row. Looks up the person and the other side's first
 * name so callers pass ids only. Never throws.
 */
export async function logPersonActivity(
  admin: SupabaseClient,
  args: {
    attendeeId: string | null | undefined;
    eventId: string | null;
    kind: ActivityKind;
    otherAttendeeId?: string | null;
  },
): Promise<void> {
  if (!args.attendeeId) return;
  try {
    const [{ data: me }, { data: other }] = await Promise.all([
      admin
        .from("event_attendees")
        .select("person_id")
        .eq("id", args.attendeeId)
        .maybeSingle<{ person_id: string | null }>(),
      args.otherAttendeeId
        ? admin
            .from("event_attendees")
            .select("name")
            .eq("id", args.otherAttendeeId)
            .maybeSingle<{ name: string }>()
        : Promise.resolve({ data: null as { name: string } | null }),
    ]);
    if (!me?.person_id) return;
    await admin.from("attendee_activity").insert({
      person_id: me.person_id,
      event_id: args.eventId,
      kind: args.kind,
      other_first_name: other?.name?.trim().split(/\s+/)[0] ?? null,
    });
  } catch {
    // History is nice to have; it never blocks the action.
  }
}
