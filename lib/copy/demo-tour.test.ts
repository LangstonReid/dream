import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

import { demoOrganizerData } from "@/lib/demo/organizer-data";
import { DEMO_SCALE, demoTour, TOUR_SCREENS, TOURS } from "./demo-tour";

describe("the guided demo", () => {
  const rooms = Object.values(demoOrganizerData()).filter(
    (r) => r.attendees.length > 0,
  );

  test("headline numbers match the sample rooms", () => {
    expect(rooms.length).toBe(DEMO_SCALE.rooms);
    expect(rooms.reduce((n, r) => n + r.attendees.length, 0)).toBe(
      DEMO_SCALE.people,
    );
    expect(rooms.reduce((n, r) => n + r.matches.length, 0)).toBe(
      DEMO_SCALE.introductions,
    );
  });

  test("every organizer step points at a demo room that exists", () => {
    const ids = new Set(Object.keys(demoOrganizerData()));
    for (const step of TOURS.organizer) {
      const id = step.path.split("/")[3];
      if (id) expect(ids.has(id), step.path).toBe(true);
    }
  });

  test("every anchor is marked somewhere in the app", () => {
    const files = [
      "app/(organizer)/dashboard/page.tsx",
      "app/(organizer)/dashboard/events/[id]/page.tsx",
      "app/(organizer)/dashboard/events/[id]/members/page.tsx",
      "components/organisms/event-workspace-header/event-workspace-header.tsx",
      "components/organisms/match-panel-view/match-panel-view.tsx",
      "components/dream/home-view.tsx",
      "components/dream/matches-view.tsx",
      "app/demo/attendee/dreams/page.tsx",
    ];
    const source = files.map((f) => readFileSync(f, "utf8")).join("\n");
    for (const step of [...TOURS.organizer, ...TOURS.member])
      expect(source.includes(`data-tour="${step.anchor}"`), step.anchor).toBe(
        true,
      );
  });

  test("every step's page is a screen the guide checks off", () => {
    for (const tour of ["organizer", "member"] as const) {
      const paths = new Set(TOUR_SCREENS[tour].map((s) => s.path));
      for (const step of TOURS[tour]) expect(paths.has(step.path)).toBe(true);
    }
  });

  test("copy has no em dashes", () => {
    expect(JSON.stringify([demoTour, TOURS, TOUR_SCREENS])).not.toContain("—");
  });
});
