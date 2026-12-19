/** copy-ok
 * Home strings. Source: dream-attendee-account-brief.md, Section 7.4.
 */
export const home = {
  /** Read out while a Home screen is loading. */
  loading: { label: "Loading" },
  handoff: {
    line: "Your dreams now have a home.",
    body: "Everything you wrote for {event} is here. Sign in from dream.inc any time with {email}.",
    cta: "Open Home",
  },
  greeting: {
    morning: "Good morning, {first_name}.",
    afternoon: "Good afternoon, {first_name}.",
    evening: "Good evening, {first_name}.",
  },
  orientation: {
    invited: "You're here because {event} invited you.",
    default: "Your dreams, your gives, and the people who can help.",
  },
  events: {
    /** The only date an event shows: when it was created (FR-EVT-3). */
    created: "Created {date}",
    label: "Your events",
    latest: "Latest",
    next: "Your next event will appear here.",
    none_title: "Your first event will appear here.",
    none_body:
      "Organizers invite you. When they do, your dreams and gives come with you.",
  },
  /** The host's profile on the event page (SRS FR-PRO-1). */
  host: {
    label: "Hosted by",
    organization: "Organization",
    email: "Email",
    phone: "Phone",
    website: "Website",
  },
  // An event shows no start, end or countdown (FR-EVT-4). Its status says only
  // whether it is open, matching, or closed.
  status: {
    open: "Open",
    matching: "Matching",
    closed: "Closed",
  },
  waiting: {
    label: "Waiting on you",
    empty: "Nothing waiting. Matches from {event} will show up here.",
    empty_generic: "Nothing waiting yet.",
    all: "See all matches",
  },
  log: {
    label: "How you got here",
    full: "Full history",
    invited: "{organizer} invited you to {event}",
    joined: "You joined {event}",
    matched: "You were matched with {name} at {event}",
    accepted: "You accepted a match with {name}",
    introduced: "You and {name} were introduced",
    replied: "{name} replied",
    account_created: "You created your Dream account",
    password_set: "You set a password",
    entry_added: "You added a dream for {event}",
  },
  entries: {
    label: "Your dreams and gives",
    summary: "{d} dreams · {g} gives across {n} events",
    view_all: "View all",
    scope_note: "Edits here apply to {event} only.",
    use_elsewhere: "Use in another event",
    none: "Nothing written yet.",
  },
  /** The read-only demo of Home, with sample data. */
  demo: {
    banner: "You are viewing a demo with sample people. Nothing here is saved.",
    exit: "Back to Dream",
    readOnly: "Editing is off in the demo.",
  },
  error: "Home couldn't load. Try again.",
  retry: "Try again",
  nav: {
    home: "Home",
    matches: "Matches",
    messages: "Messages",
    entries: "My dreams & gives",
    /** Short label for the phone tab bar. */
    entries_short: "My entries",
    help: "Help",
    role: "Attendee",
    label: "Home",
    tabs: "Home tabs",
  },
  menu: {
    account: "Account",
    switch_org: "Switch to organizer",
    switch_home: "Switch to Home",
    signout: "Sign out",
  },
  event: {
    reply_host: "Reply to your host",
    about: "About this event",
    open_room: "Open this event's room",
  },
  account: {
    title: "Account",
    profile: "Profile",
    email: "Email",
    email_soon: "Soon",
    password: "Password",
    set_password: "Set a password",
    change_password: "Change password",
    sessions: "Sessions",
    signout_everywhere: "Sign out everywhere",
    signout: "Sign out",
  },
} as const;
