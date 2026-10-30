/** copy-ok
 * Matches page strings. Source: the client's design, matches table filter.
 */
/** The line before the conversation starter on an attendee's match (FR-MAT-8). */
export const matchNote = {
  talkAbout: "Something to talk about",
} as const;

export const matchFilters = {
  trigger: "Filter",
  status: {
    label: "Status",
    options: [
      ["all", "All statuses"],
      ["pending", "Pending"],
      ["completed", "Completed"],
    ],
  },
  messaging: {
    label: "Messaging",
    options: [
      ["any", "Any messaging"],
      ["messaged", "Messaged"],
      ["not_messaged", "Not messaged"],
    ],
  },
  time: {
    label: "Time",
    options: [
      ["all", "All time"],
      ["7d", "Last 7 days"],
      ["30d", "Last 30 days"],
    ],
  },
} as const;

/** Matches table rows and the suggestions modal actions. */
export const matchRows = {
  skip: "Skip",
  skip_selected: "Skip selected",
  skipping: "Skipping...",
  created: "Created {date}",
  last_activity: "Last activity {date}",
  no_activity: "No activity yet",
  email_one: "{n} email",
  email_many: "{n} emails",
} as const;

/** The Match snapshot panel beside the table. */
export const matchSnapshot = {
  title: "Match snapshot",
  refresh: "Refresh matches",
  refreshed: "Matches refreshed.",
  active: "Active",
  pending: "Pending",
  completed: "Completed",
  archived: "Archived",
  accept_rate: "Accept rate",
  average_score: "Average score",
  no_replies: "No replies yet",
  no_suggestions: "No suggestions",
  pending_by_tier: "Pending by tier",
} as const;
