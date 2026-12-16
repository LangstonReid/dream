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
  for_label: "For:",
  pair_between: "matched with",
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

/** The background "accept many suggestions" job and its progress panel. */
export const bulkAccept = {
  stageAccepting: "Creating matches",
  stageEmailing: "Sending emails",
  doneTitle: "Matches created",
  failedTitle: "Could not finish",
  progress: "{done} of {of}",
  keepsRunning: "This keeps running if you close this page.",
  summary: "{accepted} matches created, {notified} emails sent.",
  notCreated: "{n} could not be created and are still listed.",
  notSent: "{n} emails could not be sent yet.",
  started: "Creating {n} matches in the background.",
  startFailed: "Could not start. Please try again.",
  alreadyRunning:
    "Matches are already being created for this event. Try again when it finishes.",
  dismiss: "Hide",
} as const;

export const matchRequests = {
  rateLimited: "Too many requests. Try again in a few minutes.",
} as const;
