import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: Array<Record<string, unknown>> = [];

vi.mock("./_transport", () => ({
  dreamSender: () => "Dream <hello@dream.inc>",
  sendEmail: async (opts: Record<string, unknown>) => {
    sent.push(opts);
    return { success: true, messageId: "m1" };
  },
}));

import {
  renderOrganizerNotification,
  sendOrganizerNotification,
} from "./send-organizer-notification";

const content = {
  subject: "Subject",
  preheader: "Pre",
  heading: "Heading",
  paragraphs: ["<script>alert(1)</script> finished"],
  lines: ['Event "A" & B'],
  ctaLabel: "Open",
  ctaUrl: "https://example.com/dashboard?a=1&b=2",
};

beforeEach(() => {
  sent.length = 0;
});

describe("renderOrganizerNotification", () => {
  it("escapes every dynamic string", () => {
    const html = renderOrganizerNotification(content, "https://x/u?u=abc");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Event &quot;A&quot; &amp; B");
    expect(html).toContain("a=1&amp;b=2");
  });

  it("carries the organizer's own opt-out and a link to their settings", () => {
    const html = renderOrganizerNotification(content, "https://x/u?u=abc");
    expect(html).toContain("https://x/u?u=abc");
    expect(html).toContain("Stop these emails");
    expect(html).toContain("Choose which emails you get");
    expect(html).not.toContain("you joined an event");
  });
});

describe("sendOrganizerNotification", () => {
  it("sends with the one-click unsubscribe header and a tag", async () => {
    const result = await sendOrganizerNotification({
      to: "o@example.com",
      content,
      unsubscribeToken: "11111111-1111-1111-1111-111111111111",
      tag: "organizer_digest",
    });
    expect(result.success).toBe(true);
    expect(sent).toHaveLength(1);
    expect(String(sent[0].unsubscribeUrl)).toContain(
      "organizer-unsubscribe?u=11111111-1111-1111-1111-111111111111",
    );
    expect(sent[0].tags).toEqual({ type: "organizer_digest" });
    expect(sent[0].to).toBe("o@example.com");
  });
});
