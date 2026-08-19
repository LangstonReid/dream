/**
 * Raw database row types — snake_case matching Supabase column names exactly.
 * Do NOT use these in the UI. Convert via entity mappers in types/entities.ts.
 */

export type EventStatus = "draft" | "active" | "archived";
export type MatchDeliveryTiming = "before_during" | "after";
export type MatchingMode = "ongoing" | "pre_event";
/** Organizer's stated preference for when matches should happen, captured at
 *  event creation. Purely a data-collection field — distinct from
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

export interface DbUser {
  id: string;
  name: string | null;
  email: string;
  photo_url: string | null;
  occupation: string | null;
  personal_link: string | null;
  tenant_id: string | null;
  user_role: string;
  is_active: boolean;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbEvent {
  id: string;
  tenant_id: string;
  organizer_id: string;
  name: string;
  description: string | null;
  category: string | null;
  attendee_cap: number | null;
  status: EventStatus;
  created_at: string;
  host_name: string | null;
  cover_image_url: string | null;
  logo_url: string | null;
  accent_color: string | null;
  event_date: string | null;
  location: string | null;
  payment_completed: boolean;
  match_delivery_timing: MatchDeliveryTiming;
  match_timing_preference: MatchTimingPreference | null;
  suggested_gives: DbSuggestedGive[] | null;
  suggested_dreams: DbSuggestedDream[] | null;
  quality_calibration: DbQualityCalibration | null;
  matching_mode: string;
  ai_match_surfacing_threshold: number;
  onboarding_headline: string | null;
}

export interface DbDream {
  id: string;
  user_id: string | null;
  attendee_id: string | null;
  event_id: string;
  tenant_id: string;
  description: string;
  category: string | null;
  tags: string[] | null;
  created_at: string;
}

export interface DbGive {
  id: string;
  user_id: string | null;
  attendee_id: string | null;
  event_id: string;
  tenant_id: string;
  description: string;
  category: string | null;
  tags: string[] | null;
  created_at: string;
}

export interface DbAttendeeProfile {
  id: string;
  attendee_id: string;
  event_id: string;
  full_name: string;
  occupation: string;
  photo_url: string | null;
  personal_link: string | null;
  one_liner: string | null;
  phone: string | null;
  age_range: string | null;
  race: string | null;
  region: string | null;
  created_at: string;
}

export interface DbMatch {
  id: string;
  event_id: string;
  tenant_id: string;
  user_a_id: string | null;
  user_b_id: string | null;
  attendee_a_id: string | null;
  attendee_b_id: string | null;
  direction: MatchDirection;
  status: MatchStatus;
  created_at: string;
  notified_at: string | null;
  responded_at: string | null;
  unlocked_at: string | null;
  give_id: string | null;
  dream_id: string | null;
  draft_text: string | null;
  why_sentence: string | null;
  generated_email_subject: string | null;
  generated_email_body: string | null;
  giver_email_subject: string | null;
  giver_email_body: string | null;
  receiver_email_subject: string | null;
  receiver_email_body: string | null;
  outcome_note: string | null;
  followup_sent_at: string | null;
}

export interface DbMatchConversation {
  id: string;
  event_id: string;
  match_id: string;
  realtime_channel_key: string;
  dream_intro_body: string | null;
  dream_intro_created_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMatchMessage {
  id: string;
  event_id: string;
  match_id: string;
  conversation_id: string;
  sender_attendee_id: string;
  body: string;
  created_at: string;
  deleted_at: string | null;
}

export interface DbMatchMessageRead {
  id: string;
  conversation_id: string;
  attendee_id: string;
  last_read_at: string;
}

export interface DbMatchMessageEmailNotification {
  id: string;
  event_id: string;
  match_id: string;
  conversation_id: string;
  recipient_attendee_id: string;
  last_message_id: string;
  last_message_created_at: string;
  last_sent_at: string;
  created_at: string;
  updated_at: string;
}

export interface DbMatchSuggestion {
  id: string;
  event_id: string;
  user_a_id: string | null;
  user_b_id: string | null;
  attendee_a_id: string | null;
  attendee_b_id: string | null;
  status: SuggestionStatus;
  reasoning: string | null;
  confidence: number | null;
  give_description: string | null;
  dream_description: string | null;
  dream_id: string | null;
  give_id: string | null;
  helpfulness_score: number | null;
  triggering_lens: TriggeringLens | null;
  one_line_explanation: string | null;
  pair_state: PairState;
  verification_status: "not_required" | "passed" | "failed";
  verification_reason: string | null;
  created_at: string;
}

export interface DbMatchingRun {
  id: string;
  event_id: string;
  created_by: string;
  status: MatchingRunStatus;
  total_candidates: number;
  processed_candidates: number;
  persisted_candidates: number;
  surfaced_candidates: number;
  retry_count: number;
  prompt_version: string;
  embedding_model: string;
  scoring_model: string;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMatchingFeedbackLog {
  id: string;
  event_id: string;
  dream_id: string;
  give_id: string;
  dream_text: string;
  give_text: string;
  ai_score: number | null;
  triggering_lens: TriggeringLens | null;
  action: "accept" | "reject" | "manual";
  source: "ai_accept" | "ai_reject" | "manual";
  actor_id: string;
  created_at: string;
}

export interface DbActivityLog {
  id: string;
  event_id: string | null;
  user_id: string | null;
  attendee_id: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface DbEmailLog {
  id: string;
  user_id: string | null;
  attendee_id: string | null;
  match_id: string | null;
  event_id: string | null;
  email_type: string;
  sent_at: string;
  status: string;
}

export interface DbAttendee {
  id: string;
  event_id: string;
  tenant_id: string;
  name: string;
  email: string;
  notification_email: string | null;
  token: string;
  token_expires_at: string | null;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
  invited_at: string;
  created_at: string;
}
