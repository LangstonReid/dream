/**
 * Wording for closing an event (FR-EVT-6, FR-EVT-8). Closing stops new joins
 * and turns matching off. It never touches matches, messages or profiles, and
 * the copy says so. Stored status for a closed event stays `archived`.
 */
export const eventClosed = {
  status: {
    label: "Closed",
    hint: "No new people and no matching. Matches, messages and profiles stay as they are.",
  },
  action: "Close event",
  dialog: {
    title: "Close this event?",
    body: "New people can no longer join and matching stops. Matches, messages and profiles stay exactly as they are, and attendees can still see them.",
    confirm: "Close event",
    closing: "Closing...",
    cancel: "Cancel",
  },
  toast: {
    closed: "Event closed.",
    failed: "Could not close this event. Please try again.",
  },
  /** What a person sees on the join or invite link of a closed event. */
  page: {
    title: "This event is closed",
    body: "The organizer has closed this event, so it is not taking new people. If you already joined, your matches and messages are still in your account.",
    action: "Return to home",
  },
  /** API messages for refused writes on a closed event. */
  api: {
    blocked:
      "This event is closed and is not accepting new matches or registrations.",
    closed:
      "Event closed. No new people can join and matching is off. Matches, messages and profiles are unchanged.",
    alreadyClosed: "This event is already closed.",
    onlyActive: "Only an active event can be closed.",
    joinRefused: "This event is closed and is not accepting new people.",
    matchingRefused: "This event is closed, so matching is off.",
  },
  /** Written to a run's error reason when the event closes under it. */
  runStopped:
    "Matching stopped because the event was closed. It does not use one of your runs.",
} as const;
