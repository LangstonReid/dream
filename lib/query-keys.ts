/**
 * Centralized React Query key factory.
 * All hooks and cache invalidations reference these keys.
 */
export const queryKeys = {
  events: {
    all: ["events"] as const,
    byOrganizer: (id: string) => ["events", "organizer", id] as const,
    byTenant: (id: string) => ["events", "tenant", id] as const,
    detail: (id: string) => ["events", id] as const,
    stats: (id: string) => ["events", id, "stats"] as const,
    demographics: (id: string) => ["events", id, "demographics"] as const,
    needsManualMatch: (id: string) =>
      ["events", id, "needs-manual-match"] as const,
    matchingReadiness: (id: string) =>
      ["events", id, "matching-readiness"] as const,
    organizerStats: (organizerId: string) =>
      ["events", "organizer", organizerId, "stats"] as const,
    activity: (id: string, action: string) =>
      ["events", id, "activity", action] as const,
    organizerActivity: ["events", "organizer-activity"] as const,
    aiSuggestions: (id: string) => ["events", id, "ai-suggestions"] as const,
    matchingRun: (id: string) => ["events", id, "matching-run"] as const,
  },
  dreams: {
    all: ["dreams"] as const,
    byEvent: (eventId: string) => ["dreams", "event", eventId] as const,
    byUser: (userId: string) => ["dreams", "user", userId] as const,
    detail: (id: string) => ["dreams", id] as const,
  },
  gives: {
    all: ["gives"] as const,
    byEvent: (eventId: string) => ["gives", "event", eventId] as const,
    byUser: (userId: string) => ["gives", "user", userId] as const,
    detail: (id: string) => ["gives", id] as const,
  },
  matches: {
    all: ["matches"] as const,
    byEvent: (eventId: string) => ["matches", "event", eventId] as const,
    byUser: (userId: string) => ["matches", "user", userId] as const,
    detail: (id: string) => ["matches", id] as const,
  },
  users: {
    detail: (id: string) => ["users", id] as const,
    byTenant: (id: string) => ["users", "tenant", id] as const,
  },
  attendees: {
    byEvent: (eventId: string) => ["attendees", "event", eventId] as const,
    detail: (eventId: string, attendeeId: string) =>
      ["attendees", "event", eventId, attendeeId] as const,
  },
  messages: {
    byMatch: (eventId: string, matchId: string) =>
      ["messages", eventId, matchId] as const,
  },
  admin: {
    attendees: (eventId: string) => ["admin", "attendees", eventId] as const,
    matches: (eventId: string) => ["admin", "matches", eventId] as const,
    manualMatchingData: (eventId: string) =>
      ["admin", "manual-matching-data", eventId] as const,
    matchEmailStatuses: (eventId: string) =>
      ["admin", "match-email-statuses", eventId] as const,
    bulkAcceptJob: (eventId: string) =>
      ["admin", "bulk-accept-job", eventId] as const,
    stats: ["admin", "stats"] as const,
    activity: ["admin", "activity"] as const,
  },
} as const;
