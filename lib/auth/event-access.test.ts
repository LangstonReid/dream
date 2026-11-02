import { beforeEach, describe, expect, it, vi } from "vitest";

// The membership table the helper reads: which user belongs to which
// organization.
let members: Array<{ organization_id: string; user_id: string }> = [];
let lookups = 0;

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => {
      const filters: Record<string, string> = {};
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          filters[column] = value;
          return query;
        },
        maybeSingle: () => {
          lookups += 1;
          const row = members.find((m) =>
            Object.entries(filters).every(
              ([column, value]) =>
                (m as Record<string, string>)[column] === value,
            ),
          );
          return Promise.resolve({ data: row ?? null, error: null });
        },
      };
      return query;
    },
  }),
}));

import { getOrganizationId, isEventOrganizer } from "./event-access";

const event = { organizerId: "creator", organizationId: "org-a" };

beforeEach(() => {
  lookups = 0;
  members = [
    { organization_id: "org-a", user_id: "creator" },
    { organization_id: "org-a", user_id: "colleague" },
    { organization_id: "org-b", user_id: "outsider" },
  ];
});

describe("isEventOrganizer", () => {
  it("accepts the creator without a lookup", async () => {
    expect(await isEventOrganizer("creator", event)).toBe(true);
    expect(lookups).toBe(0);
  });

  it("accepts another organizer in the event's organization", async () => {
    expect(await isEventOrganizer("colleague", event)).toBe(true);
  });

  it("refuses an organizer from a different organization", async () => {
    expect(await isEventOrganizer("outsider", event)).toBe(false);
  });

  it("refuses someone who belongs to no organization", async () => {
    expect(await isEventOrganizer("stranger", event)).toBe(false);
  });
});

describe("getOrganizationId", () => {
  it("returns the organizer's organization", async () => {
    expect(await getOrganizationId("colleague")).toBe("org-a");
  });

  it("returns null when there is none", async () => {
    expect(await getOrganizationId("stranger")).toBeNull();
  });
});
