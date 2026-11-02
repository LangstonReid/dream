import { beforeEach, describe, expect, it, vi } from "vitest";

// Who belongs to which organization, and what the event looks like.
let members: Array<{ organization_id: string; user_id: string }> = [];
const eventRow = { organizer_id: "creator", organization_id: "org-a" };
let intent: { status: string; metadata: Record<string, string> } = {
  status: "succeeded",
  metadata: {},
};

vi.mock("@/lib/clients/stripe", () => ({
  stripe: {
    paymentIntents: { retrieve: async () => intent },
    setupIntents: { retrieve: async () => intent },
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const filters: Record<string, string> = {};
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          filters[column] = value;
          return query;
        },
        maybeSingle: () => {
          if (table === "events") {
            return Promise.resolve({ data: eventRow, error: null });
          }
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

import { verifyIntentForEvent } from "./event-activation";

beforeEach(() => {
  members = [
    { organization_id: "org-a", user_id: "creator" },
    { organization_id: "org-a", user_id: "colleague" },
    { organization_id: "org-b", user_id: "outsider" },
  ];
  intent = {
    status: "succeeded",
    metadata: { eventId: "event-1", organizerId: "creator" },
  };
});

describe("verifyIntentForEvent", () => {
  it("accepts an intent paid by the event's creator", async () => {
    expect(await verifyIntentForEvent("pi_1", "event-1")).toMatchObject({
      ok: true,
    });
  });

  it("accepts an intent paid by another organizer in the same organization", async () => {
    intent.metadata.organizerId = "colleague";
    expect(await verifyIntentForEvent("pi_1", "event-1")).toMatchObject({
      ok: true,
    });
  });

  it("refuses an intent paid by an organizer from another organization", async () => {
    intent.metadata.organizerId = "outsider";
    expect(await verifyIntentForEvent("pi_1", "event-1")).toMatchObject({
      ok: false,
    });
  });

  it("refuses an intent for a different event", async () => {
    intent.metadata.eventId = "event-2";
    expect(await verifyIntentForEvent("pi_1", "event-1")).toMatchObject({
      ok: false,
    });
  });

  it("refuses an intent that has not succeeded", async () => {
    intent.status = "requires_payment_method";
    expect(await verifyIntentForEvent("pi_1", "event-1")).toMatchObject({
      ok: false,
    });
  });

  it("refuses a setup intent that was not a full discount", async () => {
    expect(await verifyIntentForEvent("seti_1", "event-1")).toMatchObject({
      ok: false,
    });
  });
});
