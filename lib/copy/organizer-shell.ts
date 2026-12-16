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
  },
  moreEvents: (n: number) => `${n} more`,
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
