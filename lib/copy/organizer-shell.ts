/**
 * The organizer sidebar: the left column on large screens that holds the
 * event's pages, the organization links, the organizer's events and their
 * account. Layout follows the live.dream.inc workspace.
 */
export const organizerShell = {
  homeLabel: "Your events",
  wordmarkAlt: "Dream",
  role: "Organizer",
  eventHeading: "This event",
  eventNav: "Event pages",
  organizationHeading: "Organization",
  organizationNav: "Organization",
  eventsHeading: "Events",
  eventsNav: "Your events",
  links: {
    events: "Your events",
    newEvent: "New event",
    account: "Account",
    help: "Help",
  },
  moreEvents: (n: number) => `${n} more`,
} as const;

/** The searchable menu at the top of the sidebar for moving between events. */
export const eventSwitcher = {
  triggerLabel: (name: string) => `${name}. Switch event`,
  menuLabel: "Switch event",
  searchPlaceholder: "Search your events",
  noResults: (q: string) => `No events match "${q}".`,
  groups: { open: "Open", draft: "Drafts", archived: "Closed" },
  people: (n: number) =>
    n > 0
      ? `${n.toLocaleString("en-US")} ${n === 1 ? "person" : "people"}`
      : "",
  current: "Current event",
  allEvents: "All events",
  newEvent: "New event",
} as const;

/**
 * The event workspace header on large screens: the event's mark, name and
 * join link, and on the overview a row of headline numbers. Layout follows
 * the live.dream.inc event workspace.
 */
export const eventWorkspace = {
  created: (date: string) => `Created ${date}`,
  hostedBy: (host: string) => `Hosted by ${host}`,
  joinLink: "Join link",
  joinHint: "Anyone with this link can join.",
  copy: "Copy",
  copied: "Copied",
  copyLabel: "Copy the attendee join link",
  preview: "Preview the invite",
  stats: {
    attendees: "Attendees",
    matches: "Matches made",
    accepted: "Intros accepted",
    waiting: "Suggestions waiting",
  },
} as const;

/** The Dream and Give columns on the attendees table, as on live.dream.inc. */
export const attendeesTable = {
  dream: "Dream",
  give: "Give",
  none: "Not shared yet",
  searchPlaceholder: "Search by name, email, dream or give",
  more: (n: number) => `+${n} more`,
  joined: (date: string) => `Joined ${date}`,
  invited: (date: string) => `Invited ${date}`,
} as const;
