import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: Array<{ html: string; subject: string }> = [];

vi.mock("./_transport", () => ({
  eventSender: () => "Dream for Event <hello@dream.inc>",
  sendEmail: async (opts: { html: string; subject: string }) => {
    sent.push(opts);
    return { success: true, messageId: "m1" };
  },
}));

import { sendMatchNotificationEmail } from "./send-match-notification";
import { sendMatchReminderEmail } from "./send-match-reminder";

const attack = '<a href="https://evil.example">claim your prize</a>';

const common = {
  unsubscribeToken: "u1",
  to: "dreamer@example.com",
  recipientFirstName: "Ali",
  matchedFullName: "Sara Khan",
  matchedFirstName: "Sara",
  matchedOccupation: "Investor",
  matchedPhotoUrl: null,
  eventName: "Demo Night",
  eventId: "e1",
  token: "t1",
  organizerName: "Organizer",
  organizerLogoUrl: null,
  organizerAccentColor: null,
};

beforeEach(() => {
  sent.length = 0;
});

function lastHtml(): string {
  return sent[sent.length - 1]?.html ?? "";
}

describe("match emails escape the rewritten dream and give text", () => {
  it("match notification to the dream catcher", async () => {
    await sendMatchNotificationEmail({
      ...common,
      version: "dreamer",
      dreamPhrase: attack,
      giveOfferPhrase: attack,
    });
    expect(lastHtml()).not.toContain(attack);
    expect(lastHtml()).toContain(
      "&lt;a href=&quot;https://evil.example&quot;&gt;",
    );
  });

  it("match notification to the dream maker", async () => {
    await sendMatchNotificationEmail({
      ...common,
      version: "giver",
      givePhrase: attack,
      dreamGoalPhrase: attack,
    });
    expect(lastHtml()).not.toContain(attack);
  });

  it("match reminders", async () => {
    await sendMatchReminderEmail({
      ...common,
      version: "dreamer",
      dreamPhrase: attack,
    } as Parameters<typeof sendMatchReminderEmail>[0]);
    expect(lastHtml()).not.toContain(attack);
    await sendMatchReminderEmail({
      ...common,
      version: "giver",
      giveOfferPhrase: attack,
    } as Parameters<typeof sendMatchReminderEmail>[0]);
    expect(lastHtml()).not.toContain(attack);
  });
});

describe("match emails escape names in the button and preview text", () => {
  const name = "<b>Sara</b>";

  it("match notification", async () => {
    await sendMatchNotificationEmail({
      ...common,
      matchedFirstName: name,
      version: "dreamer",
      dreamPhrase: "an investor",
      giveOfferPhrase: "an introduction",
    });
    expect(lastHtml()).not.toContain(name);
    expect(lastHtml()).toContain("Meet &lt;b&gt;Sara&lt;/b&gt;");
  });

  it("match reminder", async () => {
    await sendMatchReminderEmail({
      ...common,
      matchedFullName: name,
      version: "dreamer",
      dreamPhrase: "an investor",
    } as Parameters<typeof sendMatchReminderEmail>[0]);
    expect(lastHtml()).not.toContain(name);
  });
});
