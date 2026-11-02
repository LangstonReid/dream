/**
 * Raw database row types, snake_case matching Supabase column names exactly.
 * Do NOT use these in the UI. Convert via entity mappers in types/entities.ts.
 */

export type EventStatus = "draft" | "active" | "archived";
export type MatchDeliveryTiming = "before_during" | "after";
export type MatchingMode = "ongoing" | "pre_event";
/** Organizer's stated preference for when matches should happen, captured at
 *  event creation. Purely a data-collection field, distinct from
 *  match_delivery_timing, which actually drives when notification emails fire. */
export type MatchTimingPreference = "before" | "during" | "after" | "anytime";
export type MatchDirection = "a_gives_b" | "b_gives_a";
export type MatchStatus =
  | "pending"
  | "notified"
  | "accepted"
  | "unlocked"
  | "declined"
  | "deleted";
export type SuggestionStatus = "pending_review" | "approved" | "rejected";
export type TriggeringLens =
  | "semantic_expansion"
  | "direct_intent"
  | "indirect_intent"
  | "outcome_acceleration"
  | "context";
export type PairState = "pending" | "accepted" | "denied" | "manually_created";
export type MatchingRunStatus =
  | "queued"
  | "embedding"
  | "retrieving"
  | "scoring"
  | "explaining"
  | "completed"
  | "failed";

export interface DbSuggestedGive {
  description: string;
  category: string;
}

export interface DbSuggestedDream {
  description: string;
  category: string;
}

export interface DbQualityCalibration {
  dreamLow?: string;
  dreamHigh?: string;
  dreamDescriptor?: string;
  giveLow?: string;
  giveHigh?: string;
  giveDescriptor?: string;
}

/**
 * Row types come from the generated schema so they can never drift from the
 * database. Regenerate with `pnpm db:types`. The curated string unions above
 * narrow columns the database stores as plain text.
 */
import type { Database } from "./database.gen";

export type { Database } from "./database.gen";
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Inserts<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type Updates<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type DbUser = Tables<"users_profiles">;
export type DbEvent = Omit<
  Tables<"events">,
  | "status"
  | "suggested_gives"
  | "suggested_dreams"
  | "quality_calibration"
  | "match_delivery_timing"
  | "match_timing_preference"
> & {
  status: EventStatus;
  suggested_gives: DbSuggestedGive[] | null;
  suggested_dreams: DbSuggestedDream[] | null;
  quality_calibration: DbQualityCalibration | null;
  match_delivery_timing: MatchDeliveryTiming;
  match_timing_preference: MatchTimingPreference | null;
};
export type DbDream = Tables<"dreams">;
export type DbGive = Tables<"gives">;
export type DbAttendeeProfile = Tables<"attendee_profiles">;
export type MatchVerificationStatus = "passed" | "failed" | "not_required";
export type DbMatch = Omit<
  Tables<"matches">,
  "status" | "direction" | "verification_status"
> & {
  status: MatchStatus;
  direction: MatchDirection;
  verification_status: MatchVerificationStatus | null;
};
export type DbMatchConversation = Tables<"match_conversations">;
export type DbMatchMessage = Tables<"match_messages">;
export type DbMatchMessageRead = Tables<"match_message_reads">;
export type DbMatchMessageEmailNotification =
  Tables<"match_message_email_notifications">;
export type DbMatchSuggestion = Omit<
  Tables<"match_suggestions">,
  "status" | "pair_state" | "triggering_lens" | "verification_status"
> & {
  status: SuggestionStatus | null;
  pair_state: PairState | null;
  triggering_lens: TriggeringLens | null;
  verification_status: MatchVerificationStatus | null;
};
export type DbMatchingRun = Omit<Tables<"matching_runs">, "status"> & {
  status: MatchingRunStatus;
};
export type DbMatchingFeedbackLog = Omit<
  Tables<"matching_feedback_logs">,
  "action" | "metadata"
> & {
  action: "accept" | "reject" | "manual";
  metadata: Record<string, unknown> | null;
};
export type DbActivityLog = Omit<Tables<"activity_log">, "metadata"> & {
  metadata: Record<string, unknown> | null;
};
export type DbEmailLog = Tables<"email_log">;
export type DbAttendee = Tables<"event_attendees">;
