/**
 * App-level domain entity types — camelCase for use throughout the application.
 * Mapped from raw DB types via the toXxx() mapper functions below.
 */

import type {
  DbUser,
  DbEvent,
  DbDream,
  DbGive,
  DbMatch,
  DbMatchSuggestion,
  DbActivityLog,
  DbEmailLog,
  DbAttendee,
  DbAttendeeProfile,
  EventStatus,
  MatchDirection,
  MatchStatus,
  SuggestionStatus,
} from "./database";

// ─── Re-export enums ───────────────────────────────────────────────────────────
export type { EventStatus, MatchDirection, MatchStatus, SuggestionStatus };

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
  tenantId: string;
  organizerId: string;
  name: string;
  description: string | null;
  category: string | null;
  attendeeCap: number | null;
  status: EventStatus;
  createdAt: string;
  hostName: string | null;
  coverImageUrl: string | null;
  accentColor: string | null;
  eventDate: string | null;
  location: string | null;
  paymentCompleted: boolean;
  attendeeCount: number;
}

export interface Dream {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  eventId: string;
  tenantId: string;
  description: string;
  category: string | null;
  tags: string[];
  createdAt: string;
}

export interface Give {
  id: string;
  userId: string | null;
  attendeeId: string | null;
  eventId: string;
  tenantId: string;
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
  giveId: string | null;
  dreamId: string | null;
  draftText: string | null;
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
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  eventId: string;
  userId: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface EmailLog {
  id: string;
  userId: string;
  matchId: string | null;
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
  status?: EventStatus;
  hostName?: string;
  coverImageUrl?: string;
  accentColor?: string;
  eventDate?: string;
  location?: string;
}

export interface UpdateEventInput {
  name?: string;
  description?: string;
  category?: string;
  attendeeCap?: number;
  status?: EventStatus;
  hostName?: string;
  coverImageUrl?: string;
  accentColor?: string;
  eventDate?: string;
  location?: string;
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
}

export interface LogActivityInput {
  eventId: string;
  userId: string;
  action: string;
  metadata?: Record<string, unknown>;
}

export interface LogEmailInput {
  userId: string;
  matchId?: string;
  emailType: string;
  status: string;
}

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
  organizerId: db.organizer_id,
  name: db.name,
  description: db.description,
  category: db.category,
  attendeeCap: db.attendee_cap,
  status: db.status,
  createdAt: db.created_at,
  hostName: db.host_name ?? null,
  coverImageUrl: db.cover_image_url ?? null,
  accentColor: db.accent_color ?? null,
  eventDate: db.event_date ?? null,
  location: db.location ?? null,
  paymentCompleted: db.payment_completed ?? false,
  attendeeCount: 0,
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
  giveId: db.give_id ?? null,
  dreamId: db.dream_id ?? null,
  draftText: db.draft_text ?? null,
});

export const toMatchSuggestion = (db: DbMatchSuggestion): MatchSuggestion => ({
  id: db.id,
  eventId: db.event_id,
  userAId: db.user_a_id ?? null,
  userBId: db.user_b_id ?? null,
  attendeeAId: db.attendee_a_id ?? null,
  attendeeBId: db.attendee_b_id ?? null,
  status: db.status,
  reasoning: db.reasoning ?? null,
  createdAt: db.created_at,
});

export const toActivityLog = (db: DbActivityLog): ActivityLog => ({
  id: db.id,
  eventId: db.event_id,
  userId: db.user_id,
  action: db.action,
  metadata: db.metadata,
  createdAt: db.created_at,
});

export const toEmailLog = (db: DbEmailLog): EmailLog => ({
  id: db.id,
  userId: db.user_id,
  matchId: db.match_id,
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
  token: db.token,
  tokenExpiresAt: db.token_expires_at,
  onboardingCompleted: db.onboarding_completed,
  onboardingCompletedAt: db.onboarding_completed_at,
  invitedAt: db.invited_at,
  createdAt: db.created_at,
});
