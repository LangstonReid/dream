import { describe, expect, it } from "vitest";

import {
  acceptedContent,
  digestContent,
  onboardingContent,
  weeklyContent,
} from "./organizer-notification-content";

describe("organizer notification content", () => {
  it("names the attendee and the event when someone finishes onboarding", () => {
    const content = onboardingContent({
      eventId: "e1",
      eventName: "Pool party",
      attendeeName: "Sam",
    });
    expect(content.subject).toBe("Sam finished onboarding for Pool party");
    expect(content.ctaUrl).toContain("/dashboard/events/e1/members");
  });

  it("says whether the other person still has to accept", () => {
    const waiting = acceptedContent({
      eventId: "e1",
      eventName: "Pool party",
      accepterName: "Sam",
      otherName: "Alex",
      bothAccepted: false,
    });
    expect(waiting.paragraphs.join(" ")).toContain("Waiting on Alex");
    const both = acceptedContent({
      eventId: "e1",
      eventName: "Pool party",
      accepterName: "Alex",
      otherName: "Sam",
      bothAccepted: true,
    });
    expect(both.paragraphs.join(" ")).toContain("unlocked");
    expect(both.ctaUrl).toContain("/dashboard/events/e1/matches");
  });

  it("counts suggestions across events, and links to the event when there is one", () => {
    const one = digestContent([{ eventId: "e1", eventName: "A", count: 1 }]);
    expect(one.subject).toBe("1 new suggested match is ready");
    expect(one.ctaUrl).toContain("/dashboard/events/e1/matches");

    const many = digestContent([
      { eventId: "e1", eventName: "A", count: 2 },
      { eventId: "e2", eventName: "B", count: 3 },
    ]);
    expect(many.subject).toBe("5 new suggested matches are ready");
    expect(many.lines).toHaveLength(2);
    expect(many.ctaUrl.endsWith("/dashboard")).toBe(true);
  });

  it("lists each event in the weekly summary", () => {
    const content = weeklyContent([
      {
        eventName: "A",
        newAttendees: 1,
        totalAttendees: 10,
        accepted: 2,
        waiting: 0,
      },
    ]);
    expect(content.lines?.[0]).toBe(
      "A: 1 new attendee (10 in all), 2 matches accepted, 0 suggestions waiting",
    );
  });

  it("never uses an em dash or names how matches are found", () => {
    const all = [
      onboardingContent({ eventId: "e", eventName: "E", attendeeName: "S" }),
      acceptedContent({
        eventId: "e",
        eventName: "E",
        accepterName: "S",
        otherName: "O",
        bothAccepted: true,
      }),
      digestContent([{ eventId: "e", eventName: "E", count: 2 }]),
      weeklyContent([
        {
          eventName: "E",
          newAttendees: 0,
          totalAttendees: 0,
          accepted: 0,
          waiting: 0,
        },
      ]),
    ];
    const text = JSON.stringify(all);
    expect(text).not.toContain("—");
    expect(text).not.toMatch(/\bAI\b|algorithm|machine learning/i);
  });
});
