/**
 * The public pricing page (/pricing). Plans and prices come from PRICING in
 * landing-page.ts so the landing section and this page never disagree.
 */

export const PRICING_PAGE = {
  seo: {
    title: "Pricing · Dream",
    description:
      "One price for the whole room. Pay once for an event or monthly for a community. Members never pay.",
  },
  hero: {
    eyebrow: "Pricing",
    h1Lead: "One price for the whole room.",
    h1Accent: "No seat math.",
    lead: "Pay once for a single event, or monthly for a community that keeps meeting. Your members never pay and never see a paywall.",
  },
  recommended: "Most hosts pick this",
  pilot: {
    eyebrow: "Not sure yet",
    title: "Run your first room as a free pilot.",
    body: "We set it up with you, in your brand. You share one link, Dream suggests introductions, you approve every one. If it works, you pick a plan. If it doesn't, you owe nothing.",
    cta: "Ask for a pilot",
    href: "mailto:hello@dream.inc?subject=Dream%20pilot",
    demo: "Explore the demo first",
  },
  compare: {
    eyebrow: "Side by side",
    h2Lead: "What you get,",
    h2Accent: "line by line.",
    columns: ["Feature", "One event", "Community"],
    /** true is a tick, false is a dash, a string is shown as is. */
    rows: [
      ["Members", "Unlimited", "Unlimited"],
      ["Billing", "$3,000 once", "$100 a month"],
      ["Matching rounds", "Up to 2 a week", "Up to 2 a week, every week"],
      ["Your logo and colors on invite and onboarding", true, true],
      ["Review every introduction before it's sent", true, true],
      ["The reason behind every match", true, true],
      ["Introductions by text and email", true, true],
      ["Results report", "After the event", "Every month"],
      ["Member tracking over time", false, true],
      ["Hosts", "1", "Up to 5"],
    ] as Array<[string, string | boolean, string | boolean]>,
    yes: "Included",
    no: "Not included",
    note: "Prices in US dollars. Running a series of events?",
    noteLink: "Write to us",
    noteHref: "mailto:hello@dream.inc?subject=Dream%20for%20a%20series",
    noteTail: "and we'll price the series.",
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
        id: "pricing-size",
        q: "How many people do I need?",
        a: "Matching opens once 20 people have finished joining. Below that, the room is too small to find pairs worth making. There is no upper limit.",
      },
      {
        id: "pricing-review",
        q: "Do I see the matches before my members do?",
        a: "Yes. Every match lands in your review queue with the reason behind it. Approve them one by one, approve a batch, or skip any that don't feel right.",
      },
      {
        id: "pricing-switch",
        q: "Can I start with one event and move to a community?",
        a: "Yes. Your members, their Dreams and Gives, and every introduction carry over. Write to us and we'll move it over.",
      },
      {
        id: "pricing-cancel",
        q: "What happens if I cancel a community plan?",
        a: "Matching stops at the end of the month you paid for. You keep your reports, and members keep the introductions they already have.",
      },
      {
        id: "pricing-after",
        q: "What do I get after an event?",
        a: "A results report: who joined, who matched, which introductions both people accepted, and what your room wants and offers most. It's built to share with your team or sponsors.",
      },
    ],
  },
};
