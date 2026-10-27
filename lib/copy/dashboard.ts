/**
 * Organizer dashboard strings: the events list. Sentence case, no em dashes.
 */
export const eventsIndex = {
  title: "Your events",
  newEvent: "New event",
  welcome: {
    title: "Welcome to Dream",
    subtitle:
      "Your account is live. Create your first event and start matching.",
  },
  filterAll: "All",
  loadFailed:
    "Your events could not be loaded. Please refresh the page or try again later.",
  empty: "No events yet. Create one to start matching.",
  emptyFiltered: (status: string) => `No ${status} events.`,
  showAll: "Show all events",
  created: "Created",
  stats: {
    attendees: "Attendees",
    connections: "Connections",
    waiting: "Waiting",
  },
  suggestionsWaiting: (n: number) =>
    `${n} ${n === 1 ? "suggestion" : "suggestions"} waiting`,
  menu: {
    label: "Event actions",
    edit: "Edit",
    share: "Copy invite link",
    archive: "Archive",
    delete: "Delete",
  },
  toast: {
    linkCopied: "Invite link copied to clipboard.",
    linkFailed: "Could not copy link. Please try again.",
    archived: "Event archived.",
    archiveFailed: "Could not archive the event. Please try again.",
    deleted: "Event deleted.",
    deleteFailed: "Could not delete the event. Please try again.",
  },
  remove: {
    title: "Delete this event?",
    body: "This permanently deletes the event, its attendees' dreams and gives, and all matches. This cannot be undone.",
    confirmLabel: "Type the event name to confirm",
    cancel: "Cancel",
    confirm: "Delete event",
  },
} as const;
