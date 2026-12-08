/**
 * App-level domain entity types, camelCase for use throughout the application.
 * Mapped from raw DB types via the toXxx() mapper functions below.
 */

import type {
  DbActivityLog,
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbEmailLog,
  DbEvent,
  DbGive,
  DbMatch,
  DbMatchingRun,
  DbMatchSuggestion,
  DbQualityCalibration,
  DbSuggestedDream,
  DbSuggestedGive,
  DbUser,
  EventStatus,
  MatchDeliveryTiming,
  MatchDirection,
  MatchingMode,
  MatchingRunStatus,
  MatchStatus,
  MatchTimingPreference,
  PairState,
  SuggestionStatus,
  TriggeringLens,
} from "./database";

// ─── Re-export enums ───────────────────────────────────────────────────────────
export type {
  EventStatus,
  MatchDeliveryTiming,
  MatchDirection,
  MatchStatus,
  MatchTimingPreference,
  MatchingRunStatus,
  PairState,
  SuggestionStatus,
  TriggeringLens,
};

// ─── Domain entities ───────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string | null;
  email: string;
  photoUrl: string | null;
  occupation: string | null;
  personalLink: string | null;
  tenantId: string | null;
  userRole: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Event {
  id: string;
  /** Legacy tenant id. Equal to `organizationId` for every event; kept until
   *  the code that still reads it moves over. */
  tenantId: string | null;
  /** The organization that owns this event (SRS FR-ORG-1). */
  organizationId: string;
  organizerId: string;
  name: string;
  description: string | null;
  category: string | null;
  attendeeCap: number | null;
  status: EventStatus;
  createdAt: string;
  hostName: string | null;
  /** From name on invite and onboarding emails. Falls back to hostName. */
  senderName: string | null;
  /** Reply-To on invite and onboarding emails. Falls back to the organizer's email. */
  replyTo: string | null;
  coverImageUrl: string | null;
  /** Optional custom logo URL (spec J1). Renders on attendee-facing pages in
   *  place of the Dream wordmark when set. Organizer-facing surfaces always
   *  show Dream branding regardless of this value. */
  logoUrl: string | null;
  accentColor: string | null;
  /** When the organizer closed the event, or null while it is open. */
  closedAt: string | null;
  location: string | null;
  paymentCompleted: boolean;
  attendeeCount: number;
  /** Data-collection-only preference captured at event creation (spec G1).
   *  Never affects attendee UI, matching, or email triggers. */
  matchTimingPreference: MatchTimingPreference | null;
  suggestedGives: DbSuggestedGive[] | null;
  suggestedDreams: DbSuggestedDream[] | null;
  qualityCalibration: DbQualityCalibration | null;
  matchingMode: MatchingMode;
  aiMatchSurfacingThreshold: number;
  onboardingHeadline: string | null;
}

export interface Dream {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  /** Null for person-level entries written on dream.inc before an event adopted them. */
  eventId: string | null;
  tenantId: string | null;
  description: string;
  category: string | null;
  tags: string[];
  createdAt: string;
}

export interface Give {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  /** Null for person-level entries written on dream.inc before an event adopted them. */
  eventId: string | null;
  tenantId: string | null;
  description: string;
  category: string | null;
  tags: string[];
  createdAt: string;
}

export interface AttendeeProfile {
  id: string;
  attendeeId: string;
  eventId: string;
  fullName: string;
  occupation: string;
  photoUrl: string | null;
  personalLink: string | null;
  oneLiner: string | null;
  phone: string | null;
  createdAt: string;
}

export interface Match {
  id: string;
  eventId: string;
  tenantId: string;
  userAId: string | null;
  userBId: string | null;
  attendeeAId: string | null;
  attendeeBId: string | null;
  direction: MatchDirection;
  status: MatchStatus;
  createdAt: string;
  notifiedAt: string | null;
  respondedAt: string | null;
  unlockedAt: string | null;
  acceptedByAAt: string | null;
  acceptedByBAt: string | null;
  giveId: string | null;
  dreamId: string | null;
  draftText: string | null;
  /** Cached human-tone sentence ("You can help them …" / "They can help you …").
   *  Populated lazily the first time an attendee views the match. */
  whySentence: string | null;
  /** Generated subject line for the "Generate Email" feature (spec I). Stored
   *  on first generation and never regenerated. */
  generatedEmailSubject: string | null;
  /** Generated body text for the "Generate Email" feature (spec I). */
  generatedEmailBody: string | null;
  outcomeNote: string | null;
  followupSentAt: string | null;
}

export interface MatchSuggestion {
  id: string;
  eventId: string;
  userAId: string | null;
  userBId: string | null;
  attendeeAId: string | null;
  attendeeBId: string | null;
  status: SuggestionStatus;
  reasoning: string | null;
  confidence: number | null;
  giveDescription: string | null;
  dreamDescription: string | null;
  dreamId: string | null;
  giveId: string | null;
  helpfulnessScore: number | null;
  triggeringLens: TriggeringLens | null;
  oneLineExplanation: string | null;
  pairState: PairState;
  verificationStatus: "not_required" | "passed" | "failed";
  verificationReason: string | null;
  /** Score band: excellent, strong, workable or borderline. Set by balancing. */
  band: string | null;
  /** Both directions of the pair were scored: A's give meets B's dream and the reverse. */
  isMutual: boolean;
  /** Pulled in from the next band down so a person reaches 3 (FR-MAT-7). */
  addedToReachMinimum: boolean;
  /** The note both people read, and one thing to talk about (FR-MAT-8). */
  attendeeExplanation: string | null;
  attendeeTalkingPoint: string | null;
  createdAt: string;
}

export interface MatchingRun {
  id: string;
  eventId: string;
  createdBy: string;
  status: MatchingRunStatus;
  totalCandidates: number;
  processedCandidates: number;
  persistedCandidates: number;
  surfacedCandidates: number;
  /** Exact model spend of this run, in US cents. */
  spendCents: number;
  retryCount: number;
  promptVersion: string;
  embeddingModel: string;
  scoringModel: string;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  eventId: string | null;
  userId: string | null;
  attendeeId: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface EmailLog {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  matchId: string | null;
  eventId: string | null;
  emailType: string;
  sentAt: string;
  status: string;
}

export interface AttendeeWithDetails {
  attendee: Attendee;
  dreams: Dream[];
  gives: Give[];
}

// ─── Create / Update input types ───────────────────────────────────────────────

export interface CreateUserInput {
  name?: string;
  email: string;
  photoUrl?: string;
  occupation?: string;
  personalLink?: string;
  tenantId: string;
}

export interface UpdateUserInput {
  name?: string;
  photoUrl?: string;
  occupation?: string;
  personalLink?: string;
}

export interface CreateEventInput {
  tenantId: string;
  organizerId: string;
  name: string;
  description?: string;
  category?: string;
  attendeeCap?: number;
  hostName?: string;
  senderName?: string | null;
  replyTo?: string | null;
  coverImageUrl?: string;
  logoUrl?: string;
  accentColor?: string;
  location?: string;
  matchTimingPreference?: MatchTimingPreference;
  onboardingHeadline?: string | null;
}

export interface UpdateEventInput {
  name?: string;
  description?: string;
  category?: string;
  attendeeCap?: number;
  hostName?: string;
  senderName?: string | null;
  replyTo?: string | null;
  coverImageUrl?: string;
  logoUrl?: string | null;
  accentColor?: string;
  location?: string;
  matchingMode?: MatchingMode;
  onboardingHeadline?: string | null;
}

export interface CreateDreamInput {
  userId?: string;
  attendeeId?: string;
  eventId: string;
  tenantId: string;
  description: string;
  category?: string;
  tags?: string[];
}

export interface UpdateDreamInput {
  description?: string;
  category?: string;
  tags?: string[];
}

export interface CreateGiveInput {
  userId?: string;
  attendeeId?: string;
  eventId: string;
  tenantId: string;
  description: string;
  category?: string;
  tags?: string[];
}

export interface UpdateGiveInput {
  description?: string;
  category?: string;
  tags?: string[];
}

export interface CreateMatchInput {
  eventId: string;
  tenantId: string;
  userAId: string;
  userBId: string;
  direction: MatchDirection;
}

export interface CreateAttendeeMatchInput {
  eventId: string;
  tenantId: string;
  attendeeAId: string;
  attendeeBId: string;
  direction: MatchDirection;
  giveId?: string;
  dreamId?: string;
}

export interface CreateMatchSuggestionInput {
  eventId: string;
  userAId?: string;
  userBId?: string;
  attendeeAId?: string;
  attendeeBId?: string;
  reasoning?: string;
  dreamId?: string;
  giveId?: string;
  helpfulnessScore?: number;
  triggeringLens?: TriggeringLens;
  oneLineExplanation?: string;
}

export interface LogActivityInput {
  eventId: string;
  /** Either userId (organizer / super_admin) OR attendeeId (token-authed) is required. */
  userId?: string;
  attendeeId?: string;
  action: string;
  metadata?: Record<string, unknown>;
}

export interface LogEmailInput {
  /** Either userId OR attendeeId is required. */
  userId?: string;
  attendeeId?: string;
  eventId?: string;
  matchId?: string;
  /** What an organizer email is about, unique per recipient and type. */
  dedupeKey?: string;
  emailType: string;
  status: string;
  /** Provider message id, when the send reached the provider. */
  providerMessageId?: string | null;
  /** Failure reason, when the send failed. */
  error?: string | null;
  /** Address the message was sent to. */
  toEmail?: string | null;
  /** Tries made, including the first. */
  attempts?: number | null;
  /** Short failure reason, for example `rate_limited`. */
  errorCode?: string | null;
}

/**
 * Canonical lifecycle email types. Every send goes through this union, no
 * ad-hoc strings. Match-lifecycle types live alongside the attendee-facing
 * types so a single orchestrator handles all of them.
 */
export type MatchEmailType =
  | "match_notification"
  | "contact_reveal"
  | "celebratory"
  | "reminder"
  | "match_deleted";

export type EmailType =
  | MatchEmailType
  | "attendee_invitation"
  | "dashboard_ready"
  | "post_event_summary"
  | "post_event_followup"
  | "post_event_followup_reach_out_reminder"
  | "attendee_magic_link"
  | "message_notification"
  | "organizer_welcome"
  | "account_signin"
  | "account_setpassword"
  | "account_reset"
  | "account_noaccount"
  | "account_welcome"
  | "organizer_onboarding_complete"
  | "organizer_match_accepted"
  | "organizer_digest"
  | "organizer_weekly";

/**
 * email_log statuses that mean "this email went out". The Resend webhook
 * upgrades `sent` to `delivered`, so every dedup check must accept both.
 */
export const SENT_STATUSES = ["sent", "delivered"] as const;

/**
 * Emails an attendee can opt out of. Everything else (invites, sign-in links,
 * the "your profile is live" email, organizer emails) always sends unless the
 * address has hard-bounced.
 */
export const LIFECYCLE_EMAIL_TYPES: ReadonlySet<EmailType> = new Set<EmailType>(
  [
    "match_notification",
    "contact_reveal",
    "celebratory",
    "reminder",
    "match_deleted",
    "post_event_followup",
    "post_event_followup_reach_out_reminder",
    "message_notification",
  ],
);

/**
 * Canonical activity_log action names. Use this constant from API routes, * never pass a raw string. Adding a new action means adding it here first.
 */
export const ACTIVITY_ACTIONS = {
  EVENT_CREATED: "event.created",
  EVENT_UPDATED: "event.updated",
  EVENT_ACTIVATED: "event.activated",
  /** Older log rows use EVENT_ARCHIVED. New closes write EVENT_CLOSED. */
  EVENT_ARCHIVED: "event.archived",
  EVENT_CLOSED: "event.closed",
  EVENT_DELETED: "event.deleted",
  ATTENDEE_INVITED: "attendee.invited",
  ATTENDEES_BULK_INVITED: "attendees.bulk_invited",
  ATTENDEE_INVITE_RESENT: "attendee.invite_resent",
  ATTENDEE_INVITE_CLICKED: "attendee.invite_clicked",
  ATTENDEE_DELETED: "attendee.deleted",
  ATTENDEE_ONBOARDING_COMPLETED: "attendee.onboarding_completed",
  ATTENDEE_PROFILE_UPDATED: "attendee.profile_updated",
  ATTENDEE_MATCH_OPENED: "attendee.match_opened",
  ATTENDEE_CONTACT_COPIED: "attendee.contact_copied",
  ATTENDEE_CONNECTED: "attendee.connected",
  ATTENDEE_DREAM_DELETED: "attendee.dream_deleted",
  ATTENDEE_GIVE_DELETED: "attendee.give_deleted",
  MATCH_CREATED: "match.created",
  MATCH_AI_ACCEPTED: "match.ai_accepted",
  MATCH_NOTIFIED: "match.notified",
  MATCH_ACCEPTED: "match.accepted",
  MATCH_DECLINED: "match.declined",
  MATCH_DELETED: "match.deleted",
  CONTACT_REVEALED: "contact.revealed",
  SUGGESTION_REJECTED: "suggestion.rejected",
  MATCH_OUTCOME_RECORDED: "match.outcome_recorded",
  MATCH_DECLINED_BY_LINK: "match.declined_by_link",
  ATTENDEE_MAGIC_LINK_REQUESTED: "attendee.magic_link_requested",
  ATTENDEE_REACH_OUT_CLICKED: "attendee.reach_out_clicked",
} as const;

export type ActivityAction =
  (typeof ACTIVITY_ACTIONS)[keyof typeof ACTIVITY_ACTIONS];

// ─── Mappers: DB → Entity ──────────────────────────────────────────────────────

export const toUser = (db: DbUser): User => ({
  id: db.id,
  name: db.name,
  email: db.email,
  photoUrl: db.photo_url,
  occupation: db.occupation,
  personalLink: db.personal_link,
  tenantId: db.tenant_id,
  userRole: db.user_role,
  isActive: db.is_active,
  isDeleted: db.is_deleted,
  deletedAt: db.deleted_at,
  createdAt: db.created_at,
  updatedAt: db.updated_at,
});

export const toEvent = (db: DbEvent): Event => ({
  id: db.id,
  tenantId: db.tenant_id,
  organizationId: db.organization_id,
  organizerId: db.organizer_id,
  name: db.name,
  description: db.description,
  category: db.category,
  attendeeCap: db.attendee_cap,
  status: db.status,
  createdAt: db.created_at,
  hostName: db.host_name ?? null,
  senderName: db.sender_name ?? null,
  replyTo: db.reply_to ?? null,
  coverImageUrl: db.cover_image_url ?? null,
  logoUrl: db.logo_url ?? null,
  accentColor: db.accent_color ?? null,
  closedAt: db.closed_at ?? null,
  location: db.location ?? null,
  paymentCompleted: db.payment_completed ?? false,
  attendeeCount: 0,
  matchTimingPreference: db.match_timing_preference ?? null,
  suggestedGives: db.suggested_gives ?? null,
  suggestedDreams: db.suggested_dreams ?? null,
  qualityCalibration: db.quality_calibration ?? null,
  matchingMode: (db.matching_mode as MatchingMode) ?? "pre_event",
  aiMatchSurfacingThreshold: db.ai_match_surfacing_threshold ?? 75,
  onboardingHeadline: db.onboarding_headline ?? null,
});

export const toDream = (db: DbDream): Dream => ({
  id: db.id,
  userId: db.user_id,
  attendeeId: db.attendee_id,
  eventId: db.event_id,
  tenantId: db.tenant_id,
  description: db.description,
  category: db.category,
  tags: db.tags ?? [],
  createdAt: db.created_at,
});

export const toGive = (db: DbGive): Give => ({
  id: db.id,
  userId: db.user_id,
  attendeeId: db.attendee_id,
  eventId: db.event_id,
  tenantId: db.tenant_id,
  description: db.description,
  category: db.category,
  tags: db.tags ?? [],
  createdAt: db.created_at,
});

export const toAttendeeProfile = (db: DbAttendeeProfile): AttendeeProfile => ({
  id: db.id,
  attendeeId: db.attendee_id,
  eventId: db.event_id,
  fullName: db.full_name,
  occupation: db.occupation,
  photoUrl: db.photo_url,
  personalLink: db.personal_link,
  oneLiner: db.one_liner ?? null,
  phone: db.phone ?? null,
  createdAt: db.created_at,
});

export const toMatch = (db: DbMatch): Match => ({
  id: db.id,
  eventId: db.event_id,
  tenantId: db.tenant_id,
  userAId: db.user_a_id,
  userBId: db.user_b_id,
  attendeeAId: db.attendee_a_id ?? null,
  attendeeBId: db.attendee_b_id ?? null,
  direction: db.direction,
  status: db.status,
  createdAt: db.created_at,
  notifiedAt: db.notified_at,
  respondedAt: db.responded_at,
  unlockedAt: db.unlocked_at,
  acceptedByAAt: db.accepted_by_a_at ?? null,
  acceptedByBAt: db.accepted_by_b_at ?? null,
  giveId: db.give_id ?? null,
  dreamId: db.dream_id ?? null,
  draftText: db.draft_text ?? null,
  whySentence: db.why_sentence ?? null,
  generatedEmailSubject: db.generated_email_subject ?? null,
  generatedEmailBody: db.generated_email_body ?? null,
  outcomeNote: db.outcome_note ?? null,
  followupSentAt: db.followup_sent_at ?? null,
});

export const toMatchSuggestion = (db: DbMatchSuggestion): MatchSuggestion => ({
  id: db.id,
  eventId: db.event_id,
  userAId: db.user_a_id ?? null,
  userBId: db.user_b_id ?? null,
  attendeeAId: db.attendee_a_id ?? null,
  attendeeBId: db.attendee_b_id ?? null,
  status: db.status ?? "pending_review",
  reasoning: db.reasoning ?? null,
  confidence: db.confidence ?? null,
  giveDescription: db.give_description ?? null,
  dreamDescription: db.dream_description ?? null,
  dreamId: db.dream_id ?? null,
  giveId: db.give_id ?? null,
  helpfulnessScore: db.helpfulness_score ?? db.confidence ?? null,
  triggeringLens: db.triggering_lens ?? null,
  oneLineExplanation: db.one_line_explanation ?? db.reasoning ?? null,
  pairState: db.pair_state ?? "pending",
  verificationStatus: db.verification_status ?? "not_required",
  verificationReason: db.verification_reason ?? null,
  band: db.band ?? null,
  isMutual: db.is_mutual ?? false,
  addedToReachMinimum: db.added_to_reach_minimum ?? false,
  attendeeExplanation: db.attendee_explanation ?? null,
  attendeeTalkingPoint: db.attendee_talking_point ?? null,
  createdAt: db.created_at,
});

export const toMatchingRun = (db: DbMatchingRun): MatchingRun => ({
  id: db.id,
  eventId: db.event_id,
  createdBy: db.created_by,
  status: db.status,
  totalCandidates: db.total_candidates,
  processedCandidates: db.processed_candidates,
  persistedCandidates: db.persisted_candidates,
  surfacedCandidates: db.surfaced_candidates,
  spendCents: Number(db.spend_cents),
  retryCount: db.retry_count,
  promptVersion: db.prompt_version,
  embeddingModel: db.embedding_model,
  scoringModel: db.scoring_model,
  errorMessage: db.error_message,
  startedAt: db.started_at,
  completedAt: db.completed_at,
  createdAt: db.created_at,
  updatedAt: db.updated_at,
});

export const toActivityLog = (db: DbActivityLog): ActivityLog => ({
  id: db.id,
  eventId: db.event_id,
  userId: db.user_id,
  attendeeId: db.attendee_id ?? null,
  action: db.action,
  metadata: db.metadata,
  createdAt: db.created_at,
});

export const toEmailLog = (db: DbEmailLog): EmailLog => ({
  id: db.id,
  userId: db.user_id,
  attendeeId: db.attendee_id ?? null,
  matchId: db.match_id,
  eventId: db.event_id ?? null,
  emailType: db.email_type,
  sentAt: db.sent_at,
  status: db.status,
});

export interface Attendee {
  id: string;
  eventId: string;
  tenantId: string;
  name: string;
  email: string;
  photoUrl: string | null;
  notificationEmail: string | null;
  token: string;
  tokenExpiresAt: string | null;
  onboardingCompleted: boolean;
  onboardingCompletedAt: string | null;
  invitedAt: string;
  createdAt: string;
}

export interface CreateAttendeeInput {
  eventId: string;
  tenantId: string;
  name: string;
  email: string;
}

export const toAttendee = (db: DbAttendee): Attendee => ({
  id: db.id,
  eventId: db.event_id,
  tenantId: db.tenant_id,
  name: db.name,
  email: db.email,
  photoUrl: null,
  notificationEmail: db.notification_email ?? null,
  token: db.token,
  tokenExpiresAt: db.token_expires_at,
  onboardingCompleted: db.onboarding_completed,
  onboardingCompletedAt: db.onboarding_completed_at,
  invitedAt: db.invited_at,
  createdAt: db.created_at,
});
