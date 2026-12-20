/**
 * The contact form (/contact) and the email it sends. Every message lands in
 * the Dream inbox with a subject that starts "[Dream inquiry]", so it stands
 * apart from payment, sign-up and product email at a glance.
 */

export const CONTACT_TOPICS = [
  "sales",
  "pilot",
  "demo",
  "support",
  "partnerships",
  "other",
] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/** The pricing page's sizes (lib/pricing/plans.ts). A test keeps them equal. */
export const CONTACT_SIZES = [
  "Up to 50",
  "51 to 150",
  "151 to 500",
  "501 to 1,500",
  "1,501 to 5,000",
  "Over 5,000",
] as const;

export const contact = {
  seo: {
    title: "Contact · Dream",
    description:
      "Ask about pricing, a pilot or a walkthrough, or get help with Dream. A person on our team replies.",
  },
  eyebrow: "Contact",
  h1Lead: "Talk to a person",
  h1Accent: "at Dream.",
  lead: "Pricing, a pilot, a walkthrough, or help with a room you already run. Tell us a little and we'll reply to your email.",
  topics: {
    sales: "Pricing or a plan for my room",
    pilot: "A free pilot",
    demo: "A walkthrough of Dream",
    support: "Help with Dream",
    partnerships: "Press or partnerships",
    other: "Something else",
  } satisfies Record<ContactTopic, string>,
  /** Short labels for the email subject. */
  subjectLabels: {
    sales: "Sales",
    pilot: "Pilot",
    demo: "Demo",
    support: "Help",
    partnerships: "Partnerships",
    other: "Other",
  } satisfies Record<ContactTopic, string>,
  form: {
    topic: "What can we help with?",
    name: "Your name",
    email: "Work email",
    organization: "Organization",
    organizationHint: "Optional",
    role: "Your role",
    roleHint: "Optional",
    size: "How many people are in your room?",
    sizeHint: "Optional",
    sizePlaceholder: "Choose a size",
    message: "Message",
    messagePlaceholder:
      "Tell us about your event or community, and what you'd like to happen.",
    supportPlaceholder:
      "What were you trying to do, and what happened? Include the event name if it helps.",
    /** Filled in when someone arrives from a plan on the pricing page. */
    prefill: (plan: "event" | "community", size: string) =>
      plan === "event"
        ? `We're planning an event for ${size.toLowerCase()} people and would like to use Dream.`
        : `We run a community of ${size.toLowerCase()} members and would like to use Dream.`,
    submit: "Send message",
    sending: "Sending…",
  },
  errors: {
    name: "Add your name.",
    email: "Add an email we can reply to.",
    message: "Add a few words so we know how to help.",
    tooLong: "That's a little long. Keep it under 4,000 characters.",
    rateLimited:
      "You've sent a few messages already. Try again in a little while, or email hello@dream.inc.",
    failed:
      "We couldn't send that just now. Email hello@dream.inc and we'll pick it up from there.",
  },
  sent: {
    title: "Thanks. We have your message.",
    body: (email: string) =>
      `A person on our team will reply to ${email}. If it's urgent, write to hello@dream.inc.`,
    again: "Send another message",
  },
  aside: {
    emailTitle: "Prefer email?",
    email: "hello@dream.inc",
    emailBody: "Write to us directly. It reaches the same people.",
    helpTitle: "Already running a room?",
    helpBody:
      "Choose “Help with Dream” and tell us the event name. We'll look at it with you.",
    pricingTitle: "Looking for prices?",
    pricingBody: "Every size and price is on the pricing page.",
    pricingLink: "See pricing",
  },
  email: {
    subject: (topic: ContactTopic, name: string, organization: string) =>
      `[Dream inquiry · ${contact.subjectLabels[topic]}] ${name}${organization ? `, ${organization}` : ""}`,
    heading: "New message from the contact form",
    replyNote: "Reply to this email to answer them directly.",
    fields: {
      topic: "Topic",
      name: "Name",
      email: "Email",
      organization: "Organization",
      role: "Role",
      size: "Room size",
      page: "Sent from",
    },
  },
};
