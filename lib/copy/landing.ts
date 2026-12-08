/** copy-ok */

/**
 * Every string on the public page, in one file.
 *
 * The page answers four questions in order: what is this, how does it work,
 * which door is mine, where do I sign in or sign up. Two screens, nothing
 * else.
 *
 * `pnpm check:copy` enforces the banned words and em dashes. Two rules only a
 * person can check: the word "engine" appears exactly twice on the page, and
 * every line in the doors is something an organizer or an invited guest would
 * actually say out loud.
 *
 * Vocabulary: dream, give, match, introduction, organizer, attendee, room,
 * event. Never "user", never "platform".
 */

import { demoEnabled } from "@/lib/demo/mode";

export const ROUTES = {
  /** The pilot request page. */
  start: "/start",
  /** One sign-in for every role; routing happens after. */
  signIn: "/sign-in",
  signInOrganizer: "/sign-in?as=organizer",
  signInAttendee: "/sign-in?as=attendee",
  /** Attendee self-sign-up without an invite. */
  join: "/join",
  privacy: "/privacy",
} as const;

export const NAV = {
  home: "Dream home page",
  links: [
    { id: "how", label: "How it works" },
    { id: "organizers", label: "Organizers" },
    { id: "attendees", label: "Attendees" },
  ],
  signIn: "Sign in",
  start: "Start a pilot",
} as const;

export const HERO = {
  eyebrow: "Event infrastructure",
  headline: "Infrastructure for the dreams in every room.",
  subhead:
    "Payments have rails. Dreams didn't. Dream asks each person in a room what they want and what they can give, matches the pairs, and makes the introduction. Organizers run it under their name. Attendees keep one account for every room they join.",
  primary: "Start a pilot",
  secondary: "See how it works",
  meta: {
    organizer: "Organizer?",
    attendee: "Attendee?",
    link: "Sign in here.",
  },
} as const;

/**
 * The hero card: one transaction, start to finish.
 *
 * A transaction on Dream is one dream, one give, two yeses. The card lets a
 * visitor make one and read the result as a receipt, which is faster than any
 * sentence we could write about it.
 */
export const CARD = {
  label: "Transaction, example",
  aria: "Try it: pick a dream and watch it find its give.",
  pick: "Pick a dream",
  status: {
    idle: "Waiting for a dream",
    matching: "Matching",
    matched: "Matched",
  },
  rows: {
    dream: "Dream",
    give: "Give",
    strength: "Strength",
    status: "Status",
  },
  idle: {
    dream: "Pick one above",
    give: "The room answers",
    strength: "0%",
    status: "Nothing moves yet",
  },
  matchedStatus: "Waiting on two yeses",
  consent: "Both people accept before anyone's contact details are shared.",
  engine:
    "This is the matching engine. It reads every dream against every give in the room.",
  announce: (dream: string, give: string) => `Matched: ${dream} with ${give}`,
  /**
   * Four dreams from the room's own list, each with the give that answers it.
   * The keys are `HARP_ITEMS` keys, so the ring can hold the same pair the
   * receipt names. Strength is fixed per pair: this is an example, not a live
   * score, and a number that moved on every load would be a lie.
   */
  chips: [
    { key: "item-003", strength: 86 },
    { key: "item-005", strength: 91 },
    { key: "item-009", strength: 79 },
    { key: "item-127", strength: 84 },
  ],
} as const;

export const HOW = {
  id: "how",
  heading: "How a dream moves.",
  steps: [
    {
      caption: "Ask",
      heading: "Everyone writes what they want and what they can give.",
      line: "Three dreams, three gives, four minutes, in their own words.",
    },
    {
      caption: "Match",
      heading: "The engine reads every dream against every give.",
      line: "Every pair in the room is scored. The strong ones become introductions.",
    },
    {
      caption: "Introduce",
      heading: "Both people say yes. Then contact details move.",
      line: "Nobody's email or phone is shared until both sides accept.",
    },
  ],
} as const;

/**
 * The three product frames above the steps.
 *
 * Recreated from the real screens rather than screenshotted: no image
 * requests, sharp at any size, and they cannot go stale against the product.
 * The first wears a sample organizer's colour, because that is what an
 * attendee sees while they are joining.
 */
export const FRAMES = {
  ask: {
    org: "Northwind Health Guild",
    step: "Step 2 of 5",
    question: "What do you most want?",
    categories: ["Customers", "Intro", "Advice", "Hiring"],
    chosen: 1,
    dream: "An intro to a buyer at a regional grocery chain.",
    counter: "48 characters",
  },
  match: {
    dream: "close a $500k seed round",
    give: "a $25k angel check for a first-time founder",
    dreamLabel: "Dream",
    giveLabel: "Give",
  },
  introduce: {
    them: "Daniel Osei",
    you: "You",
    accepted: "Accepted",
    line: "Contact details shared",
    note: "Daniel can introduce you to three hospital system CIOs.",
  },
} as const;

export const DOORS = {
  heading: "Which door is yours?",
  organizer: {
    id: "organizers",
    eyebrow: "I run events or a community",
    heading: "Run Dream in your room.",
    lines: [
      "Invite under your name and your colours. Attendees never see ours until they finish.",
      "Every attendee writes three dreams and three gives in about four minutes.",
      "You see every match and every introduction that landed, in one place.",
    ],
    primary: { label: "Organizer sign in", href: ROUTES.signInOrganizer },
    secondary: { label: "Start a pilot", href: ROUTES.start },
  },
  attendee: {
    id: "attendees",
    eyebrow: "I was invited, or I go to events",
    heading: "Bring your dreams to every room.",
    lines: [
      "Say what you want and what you can give once. It comes with you to the next event.",
      "Your Home keeps your dreams, gives, matches and messages across every event you join.",
      "Your contact details move only after you and the other person both say yes.",
    ],
    primary: { label: "Attendee sign in", href: ROUTES.signInAttendee },
    secondary: { label: "Create your account", href: ROUTES.join },
  },
} as const;

/**
 * "Try demo" opens a read-only tour on sample data: the attendee card shows a
 * fixed sample Home, and the organizer card shows the real dashboard answering
 * from sample data (see `lib/demo/mode.ts`). It stays off until
 * NEXT_PUBLIC_DEMO_ENABLED is "true", so the live site can switch it on only
 * when the client agrees.
 */
export const DEMO = {
  label: "Try demo",
  enabled: demoEnabled(),
  attendeeHref: "/demo/attendee",
} as const;

/**
 * The pilot request page. The form itself is not built: the page points
 * people at the team's address, so nothing on the landing page ends in a 404.
 */
export const START = {
  heading: "Let's run one.",
  body: "Tell us about your program and we will set the first cohort up with you in a week.",
  cta: "Email us",
  mailSubject: "Pilot",
  signIn: "Already running Dream? Sign in.",
} as const;

/**
 * Placeholder until the client supplies the policy. The text of the policy is
 * theirs to write, so it is not invented here.
 */
export const PRIVACY = {
  title: "Privacy",
  before: "Our privacy policy is on its way. Until it is published, write to",
  after: "with any question about how Dream handles your information.",
} as const;

export const FOOTER = {
  email: "hello@dream.inc",
  privacy: "Privacy",
  admin: "Admin sign in",
  copyright: "© 2026 Dream, Inc.",
} as const;
