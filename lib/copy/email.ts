/** Email sending messages that reach an organizer through the send log. */
export const emailSendLimits = {
  capReached:
    "Not sent: the daily sending limit was reached. Send it again tomorrow.",
  /** Said after a bulk invite when the daily limit leaves some unsent. */
  invitesNotSent: (sent: number, notSent: number): string =>
    `${sent} invite${sent === 1 ? "" : "s"} sent, ${notSent} not sent because the daily email limit was reached. Send ${notSent === 1 ? "it" : "those"} again tomorrow.`,
} as const;
