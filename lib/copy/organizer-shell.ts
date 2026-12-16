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
