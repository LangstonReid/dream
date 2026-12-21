/**
 * The public pricing page (/pricing). Prices come from lib/pricing/plans.ts.
 */

import { CONTACT_ROUTES } from "@/lib/copy/contact-routes";

export const PRICING_PAGE = {
  seo: {
    title: "Pricing · Dream",
    description:
      "Priced by the size of your room. One event or an ongoing community. Members never pay.",
  },
  hero: {
    eyebrow: "Pricing",
    h1Lead: "Priced by the size",
    h1Accent: "of your room.",
    lead: "Pay for the people in the room. Your members never pay.",
  },
  value: {
    pillars: [
      { title: "Every introduction approved by you" },
      { title: "A reason behind every match" },
      { title: "Your logo and colors on the invite" },
      { title: "A results report to share" },
    ],
  },
  calculator: {
    title: "What would my room cost?",
    planLabel: "Plan",
    sizeLabel: "People in the room",
    plans: { event: "One event", community: "Community" },
    perEvent: "for the event",
    perMonth: "a month",
    perPerson: (value: string) => `About ${value} a person`,
    perMember: (value: string) => `About ${value} a member each month`,
    band: (from: number, to: number) =>
      `Covers ${from.toLocaleString("en-US")} to ${to.toLocaleString("en-US")} people`,
    cta: "Talk to us about this plan",
    custom: "Rooms this size get a plan built with you.",
    customCta: "Talk to us",
    peopleWord: "people",
  },
  plans: {
    event: {
      eyebrow: "One event",
      title: "For a conference, summit, offsite, demo day or dinner.",
      from: "From",
      cadence: "per event",
      sizes: "People",
      price: "Price",
      perPerson: "Per person",
      custom: "Custom",
      cta: "Talk to us about an event",
    },
    community: {
      eyebrow: "Community",
      title:
        "For a membership, alumni network, cohort or residence that keeps meeting.",
      from: "From",
      cadence: "a month",
      sizes: "Members",
      price: "A month",
      perPerson: "Per member",
      custom: "Custom",
      yearly: "Pay yearly and get two months free.",
      recommended: "Best value over a year",
      cta: "Talk to us about a community",
    },
  },
  bands: {
    tapHint: "Pick a size to talk to us about it.",
    rowLabel: (size: string, price: string) =>
      `${size} people, ${price}. Talk to us about this size.`,
    customLabel: (size: string) =>
      `${size} people, custom price. Talk to us about this size.`,
  },
  included: {
    eyebrow: "Every plan",
    title: "Everything is included.",
    items: [
      "Your logo and colors on the invite and sign-up",
      "Matching by what people want and what they offer",
      "You approve every introduction before it's sent",
      "A one-line reason behind every match",
      "Introductions by email, with contact details once both say yes",
      "A results report you can share with your team or sponsors",
      "Up to 5 hosts per room",
      "A person to help you, at hello@dream.inc",
    ],
  },
  enterprise: {
    title: "More than 5,000 people, or a full year of events?",
    body: "We'll build one plan for every room you run, with one invoice.",
    cta: "Talk to us",
    href: CONTACT_ROUTES.sales,
  },
  pilot: {
    eyebrow: "Not sure yet",
    title: "Run your first room as a free pilot.",
    body: "We set it up with you, in your brand. You share one link, Dream suggests introductions, you approve every one. If it works, you pick a plan. If it doesn't, you owe nothing.",
    cta: "Ask for a pilot",
    href: CONTACT_ROUTES.pilot,
    demo: "Explore the demo first",
  },
  faq: {
    eyebrow: "Questions",
    h2: "Before you decide.",
    items: [
      {
        id: "pricing-members",
        q: "Do my members pay anything?",
        a: "No. The host pays for the room. Members join with your link, write their Dreams and Gives, and never see a price.",
      },
      {
        id: "pricing-count",
        q: "How do you count the size of my room?",
        a: "For an event, everyone who joins through your link. For a community, everyone who is a member that month. You pick a size when you set up, and you can move up any time.",
      },
      {
        id: "pricing-more",
        q: "What if more people join than I planned for?",
        a: "Nobody is turned away. If your event grows into the next size, we bill the difference after it ends. A community moves to the next size from the following month.",
      },
      {
        id: "pricing-switch",
        q: "Can I start with one event and move to a community?",
        a: "Yes. Everything carries over: your members, their Dreams and Gives, every introduction and every report.",
      },
      {
        id: "pricing-cancel",
        q: "What happens if I cancel a community plan?",
        a: "Matching stops at the end of the last month you paid for. You keep the reports from every month you paid, and members keep the introductions they already have.",
      },
      {
        id: "pricing-minimum",
        q: "How many people do I need?",
        a: "Matching opens once 20 people have finished joining. Below that, the room is too small to find pairs worth making.",
      },
      {
        id: "pricing-help",
        q: "How do I get help?",
        a: "Write to hello@dream.inc or use the contact form. A person on our team reads every message and replies.",
      },
    ],
    contactCta: "Contact us",
  },
};
