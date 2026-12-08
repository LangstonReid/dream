import { findAttendeeRow } from "@/lib/auth/attendee";
import type { createAdminClient } from "@/lib/supabase/admin";
import type {
  DbAttendee,
  DbMatch,
  DbMatchConversation,
} from "@/types/database";

type AdminClient = ReturnType<typeof createAdminClient>;

interface AccessArgs {
  admin: AdminClient;
  eventId: string;
  matchId: string;
  token: string | null | undefined;
}

interface AccessSuccess {
  ok: true;
  attendee: Pick<DbAttendee, "id" | "name" | "email">;
  match: Pick<
    DbMatch,
    | "id"
    | "event_id"
    | "attendee_a_id"
    | "attendee_b_id"
    | "direction"
    | "status"
    | "dream_id"
    | "give_id"
    | "why_sentence"
  >;
}

interface AccessFailure {
  ok: false;
  status: number;
  message: string;
}

export type MatchMessageAccessResult = AccessSuccess | AccessFailure;

export async function validateUnlockedMatchMessageAccess({
  admin,
  eventId,
  matchId,
  token,
}: AccessArgs): Promise<MatchMessageAccessResult> {
  // No token is fine: a signed-in person is found through their account
  // (findAttendeeRow falls back to the session). Only a request with neither
  // is refused, below.
  const found = await findAttendeeRow(eventId, token);
  const attendee = found.data?.onboarding_completed ? found.data : null;

  if (!attendee) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }

  const { data: match } = await admin
    .from("matches")
    .select(
      "id, event_id, attendee_a_id, attendee_b_id, direction, status, dream_id, give_id, why_sentence",
    )
    .eq("id", matchId)
    .eq("event_id", eventId)
    .single<
      Pick<
        DbMatch,
        | "id"
        | "event_id"
        | "attendee_a_id"
        | "attendee_b_id"
        | "direction"
        | "status"
        | "dream_id"
        | "give_id"
        | "why_sentence"
      >
    >();

  if (
    !match ||
    (match.attendee_a_id !== attendee.id && match.attendee_b_id !== attendee.id)
  ) {
    return { ok: false, status: 404, message: "Match not found." };
  }

  if (match.status !== "unlocked") {
    return {
      ok: false,
      status: 403,
      message: "Messages are only available after the match is unlocked.",
    };
  }

  return { ok: true, attendee, match };
}

export async function ensureMatchConversation(
  admin: AdminClient,
  eventId: string,
  matchId: string,
): Promise<DbMatchConversation | null> {
  const { data: existing } = await admin
    .from("match_conversations")
    .select("*")
    .eq("match_id", matchId)
    .maybeSingle<DbMatchConversation>();

  if (existing) return existing;

  const { data: inserted, error } = await admin
    .from("match_conversations")
    .insert({ event_id: eventId, match_id: matchId })
    .select("*")
    .single<DbMatchConversation>();

  if (inserted) return inserted;

  if (error) {
    const { data: racedConversation } = await admin
      .from("match_conversations")
      .select("*")
      .eq("match_id", matchId)
      .maybeSingle<DbMatchConversation>();

    return racedConversation ?? null;
  }

  return null;
}
