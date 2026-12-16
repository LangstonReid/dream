/**
 * The guided demo: a welcome screen with two tours, step cards that point at
 * parts of the page, a guide that tracks the screens seen, and a closing card
 * with the pilot offer. Every room, organizer and person named here is sample
 * data from lib/demo (rooms.ts, organizer-data.ts, attendee.ts).
 */

export type TourId = "organizer" | "member";

export interface TourStep {
  /** The page the step lives on. */
  path: string;
  /** The data-tour value of what the card points at. */
  anchor: string;
  title: string;
  body: string;
}

export interface TourScreen {
  path: string;
  label: string;
}

/** The demo's headline numbers. A test checks them against the sample rooms. */
export const DEMO_SCALE = {
  rooms: 4,
  people: 6566,
  introductions: 3380,
};

const n = (value: number): string => value.toLocaleString("en-US");

export const demoTour = {
  welcome: {
    eyebrow: "Dream demo",
    title: "See Dream at full size",
    body: `${n(DEMO_SCALE.people)} sample people across ${DEMO_SCALE.rooms} rooms: a founders summit, a climate week, seven coliving houses and an alumni weekend. ${n(DEMO_SCALE.introductions)} introductions, each with a reason.`,
    pick: "Pick a tour. Each one takes about two minutes.",
    organizer: {
      label: "Run a room",
      body: "See what an organizer sees: every Dream and Give in the room, the introductions waiting for a yes, and why each pair fits.",
      cta: "Start the organizer tour",
    },
    member: {
      label: "Be in a room",
      body: "See what a member sees: one Home across every room they belong to, and the people who can help them next.",
      cta: "Start the member tour",
    },
    explore: "Explore on my own",
    note: "Nothing here is real and nothing you do is saved.",
  },
  step: {
    of: (i: number, total: number) => `${i} of ${total}`,
    back: "Back",
    next: "Next",
    finish: "Finish",
    close: "Close the tour",
  },
  guide: {
    label: "Guide",
    seen: (seen: number, total: number) => `${seen} of ${total} seen`,
    title: "Your tour",
    organizer: "Run a room",
    member: "Be in a room",
    restart: "Start tour",
    resume: "Resume",
    pilot: "See the pilot offer",
    close: "Close the guide",
  },
  closing: {
    eyebrow: "Pilot",
    title: "Run your next room on Dream",
    body: "What you just saw at this size can run in your room next. A pilot is free for your first event or community.",
    points: [
      "We set up the room with you, in your brand",
      "You share one link, your people join in minutes",
      "Dream suggests introductions and you approve every one",
      "After the event you see who met and what came of it",
    ],
    stats: [
      { value: n(DEMO_SCALE.people), label: "people in this demo" },
      { value: n(DEMO_SCALE.introductions), label: "introductions" },
      { value: String(DEMO_SCALE.rooms), label: "kinds of room" },
    ],
    cta: "Start a free pilot",
    ctaHref:
      "mailto:hello@dream.inc?subject=Dream%20pilot&body=Hi%20Dream%2C%20I%27d%20like%20a%20pilot%20for%20my%20next%20room.",
    copyLink: "Copy the demo link",
    copied: "Link copied",
    otherTour: {
      organizer: "Take the member tour",
      member: "Take the organizer tour",
    },
    keepExploring: "Keep exploring",
  },
};

export const TOURS: Record<TourId, TourStep[]> = {
  organizer: [
    {
      path: "/dashboard",
      anchor: "events",
      title: "Every room you run, in one place",
      body: "Four organizers, four very different rooms: a founders summit in Lisbon, a climate week in Nairobi, seven coliving houses in Brooklyn and an alumni weekend in Boston. Same Dream underneath.",
    },
    {
      path: "/dashboard/events/demo-climate",
      anchor: "event-stats",
      title: "A room of 2,960 people",
      body: "Climate Builders Week. Everyone who joined shared what they want, their Dreams, and what they can offer, their Gives. These numbers move as the room does.",
    },
    {
      path: "/dashboard/events/demo-climate",
      anchor: "suggestions",
      title: "You approve every introduction",
      body: "Dream suggests the pairs worth making and says why. Accept one, accept them all, or skip. Nobody is introduced without you.",
    },
    {
      path: "/dashboard/events/demo-climate/members",
      anchor: "attendees",
      title: "Every Dream and Give, side by side",
      body: "A founder raising for solar cold storage. A hydrologist who reviews borehole plans. Search the whole room by what people want or what they can offer.",
    },
    {
      path: "/dashboard/events/demo-climate/matches",
      anchor: "matches",
      title: "Every introduction has a reason",
      body: "Each row is a dream maker and a dream catcher, with one line on why they fit. Status shows who said yes, and when both did.",
    },
    {
      path: "/dashboard/events/demo-residents",
      anchor: "event-header",
      title: "Not only events",
      body: "Northside Living runs one room that never closes: 642 residents across seven houses. A new resident is introduced to the right neighbours the week they move in.",
    },
    {
      path: "/dashboard/events/demo-residents",
      anchor: "join-link",
      title: "One link brings a whole room in",
      body: "Send it by email, drop it in a group chat or print it at the door. People join under your name and your brand, not ours.",
    },
  ],
  member: [
    {
      path: "/demo/attendee",
      anchor: "home-greeting",
      title: "This is Alex",
      body: "Alex is building a nurse scheduling tool. Alex is at a founders summit, lives in a coliving house and went to an alumni weekend. Three rooms, one Home.",
    },
    {
      path: "/demo/attendee",
      anchor: "home-events",
      title: "Every room Alex belongs to",
      body: "Each room keeps its own people and its own organizer. Alex sees them all here and never has to sign up twice.",
    },
    {
      path: "/demo/attendee",
      anchor: "home-waiting",
      title: "The people who can help next",
      body: "Grace sold software to hospital groups for ten years and already said yes. Alex needs hospital pilots. It's Alex's turn.",
    },
    {
      path: "/demo/attendee/matches",
      anchor: "member-matches",
      title: "Both people say yes first",
      body: "Contact details only appear once both sides accept. No cold inboxes, no one-way asks.",
    },
    {
      path: "/demo/attendee/dreams",
      anchor: "entries",
      title: "What Alex wants, and what Alex gives",
      body: "Dreams are what Alex is after. Gives are how Alex helps others. In every room, Alex is a dream catcher and a dream maker.",
    },
  ],
};

/** The screens the guide checks off, by tour. */
export const TOUR_SCREENS: Record<TourId, TourScreen[]> = {
  organizer: [
    { path: "/dashboard", label: "Your rooms" },
    { path: "/dashboard/events/demo-climate", label: "A room at a glance" },
    { path: "/dashboard/events/demo-climate/members", label: "Attendees" },
    { path: "/dashboard/events/demo-climate/matches", label: "Introductions" },
    { path: "/dashboard/events/demo-residents", label: "A coliving room" },
  ],
  member: [
    { path: "/demo/attendee", label: "Alex's Home" },
    { path: "/demo/attendee/matches", label: "Matches" },
    { path: "/demo/attendee/dreams", label: "Dreams and gives" },
  ],
};
