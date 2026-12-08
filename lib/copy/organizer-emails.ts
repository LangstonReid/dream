/**
 * Emails to organizers: the four the account page's Notifications section
 * controls. Sentence case, no em dashes, and nothing that names how matches
 * are found.
 */

export const organizerEmails = {
  footerNote:
    "You are getting this because of the notification settings on your Dream account.",
  manageLabel: "Choose which emails you get",
  openEvent: "Open event",
  openDashboard: "Open your dashboard",

  onboarding: {
    subject: (name: string, event: string) =>
      `${name} finished onboarding for ${event}`,
    preheader: (name: string) => `${name} is ready to be matched.`,
    heading: "Someone finished onboarding",
    body: (name: string, event: string) =>
      `${name} finished onboarding for ${event}. Their dreams and gives are in, and they are ready to be matched.`,
    cta: "See attendees",
  },

  accepted: {
    subject: (event: string) => `A match was accepted in ${event}`,
    preheader: (name: string) => `${name} said yes to an introduction.`,
    heading: "A match was accepted",
    body: (accepter: string, other: string, event: string) =>
      `${accepter} accepted an introduction to ${other} in ${event}.`,
    bothAccepted:
      "Both people have accepted, so their contact details are now unlocked.",
    waitingOnOther: (other: string) => `Waiting on ${other} to accept.`,
    cta: "See matches",
  },

  digest: {
    subject: (count: number) =>
      count === 1
        ? "1 new suggested match is ready"
        : `${count} new suggested matches are ready`,
    preheader: "Suggested matches are waiting for your review.",
    heading: "New suggested matches",
    intro: "These events have new suggestions waiting for you to review.",
    line: (event: string, count: number) =>
      `${event}: ${count} ${count === 1 ? "suggestion" : "suggestions"}`,
    cta: "Review suggestions",
  },

  weekly: {
    subject: "Your weekly event summary",
    preheader: "How your events moved this week.",
    heading: "Your week",
    intro: "Here is how your events moved in the last seven days.",
    line: (
      event: string,
      stats: {
        newAttendees: number;
        totalAttendees: number;
        accepted: number;
        waiting: number;
      },
    ) =>
      `${event}: ${stats.newAttendees} new ${
        stats.newAttendees === 1 ? "attendee" : "attendees"
      } (${stats.totalAttendees} in all), ${stats.accepted} ${
        stats.accepted === 1 ? "match" : "matches"
      } accepted, ${stats.waiting} ${
        stats.waiting === 1 ? "suggestion" : "suggestions"
      } waiting`,
    cta: "Open your dashboard",
  },
} as const;
