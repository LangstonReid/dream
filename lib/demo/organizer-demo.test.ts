import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";

import { demoApiResponse, isDemoApiPath } from "./api";
import { DEMO_MESSAGE } from "./mode";
import { demoOrganizerData } from "./organizer-data";

const get = (path: string) =>
  demoApiResponse(new Request(`http://localhost${path}`));
const json = async (path: string) => (await get(path)).json();

describe("the organizer demo API", () => {
  const all = demoOrganizerData();
  const open = Object.values(all).find((r) => r.event.status === "active");
  if (!open) throw new Error("no open demo event");
  const id = open.event.id;

  test("lists open, finished and draft rooms", async () => {
    const body = await json("/api/events?organizerId=anyone");
    expect(body.success).toBe(true);
    const statuses = new Set(
      body.data.map((e: { status: string }) => e.status),
    );
    expect([...statuses].sort()).toEqual(["active", "archived", "draft"]);
    expect(body.data.length).toBeGreaterThanOrEqual(4);
  });

  test("every room's people have distinct names", () => {
    for (const r of Object.values(all)) {
      const names = new Set(r.attendees.map((a) => a.name));
      expect(names.size, r.event.name).toBe(r.attendees.length);
    }
  });

  test("every introduction pairs a Give with the Dream it answers", () => {
    for (const r of Object.values(all)) {
      const dreams = new Map(r.dreams.map((d) => [d.id, d]));
      const gives = new Map(r.gives.map((g) => [g.id, g]));
      for (const m of r.matches) {
        expect(m.attendeeAId).not.toBe(m.attendeeBId);
        const dream = dreams.get(m.dreamId ?? "");
        const give = gives.get(m.giveId ?? "");
        expect(dream?.attendeeId).toBe(m.attendeeBId);
        expect(give?.attendeeId).toBe(m.attendeeAId);
        const pair = r.theme.pairs.find((p) => p.dream === dream?.description);
        expect(pair?.give).toBe(give?.description);
      }
    }
  });

  test("sample text has no em dashes", () => {
    for (const r of Object.values(all)) {
      const text = JSON.stringify([
        r.event,
        r.dreams.slice(0, 40),
        r.gives.slice(0, 40),
        r.matches.slice(0, 40),
      ]);
      expect(text.includes("\u2014")).toBe(false);
    }
  });

  test("an event's numbers agree with each other", async () => {
    const stats = (await json(`/api/events/${id}/stats`)).data;
    const suggestions = (await json(`/api/events/${id}/admin/ai-suggestions`))
      .data;
    const byEvent = (await json("/api/events/organizer-stats")).data[id];
    expect(stats.pendingSuggestions).toBe(suggestions.length);
    expect(byEvent.suggestionsWaiting).toBe(suggestions.length);
    expect(byEvent.connectionsMade).toBe(stats.connectionsMade);
    expect(stats.dreamsSubmitted).toBe(open.dreams.length);
  });

  test("every suggestion names two real attendees of the event", async () => {
    const suggestions = (await json(`/api/events/${id}/admin/ai-suggestions`))
      .data;
    const names = new Set(open.attendees.map((a) => a.name));
    expect(suggestions.length).toBeGreaterThan(0);
    for (const s of suggestions) {
      expect(names.has(s.attendeeAName)).toBe(true);
      expect(names.has(s.attendeeBName)).toBe(true);
    }
  });

  test("attendees, matches, dreams and gives come back for an event", async () => {
    expect((await json(`/api/events/${id}/attendees`)).data).toHaveLength(
      open.attendees.length,
    );
    expect((await json(`/api/matches?eventId=${id}`)).data).toHaveLength(
      open.matches.length,
    );
    expect((await json(`/api/dreams?eventId=${id}`)).data).toHaveLength(
      open.dreams.length,
    );
    expect((await json(`/api/gives?eventId=${id}`)).data).toHaveLength(
      open.gives.length,
    );
  });

  test("the matches screen can name both people in every match", async () => {
    const people = (await json(`/api/events/${id}/admin/attendees`)).data;
    const known = new Set(
      people.map((p: { attendee: { id: string } }) => p.attendee.id),
    );
    for (const m of open.matches) {
      expect(known.has(m.attendeeAId ?? "")).toBe(true);
      expect(known.has(m.attendeeBId ?? "")).toBe(true);
    }
  });

  test("an attendee's detail has their own entries", async () => {
    const who = open.attendees[0];
    const detail = (await json(`/api/events/${id}/attendees/${who.id}`)).data;
    expect(detail.attendee.id).toBe(who.id);
    expect(
      detail.dreams.every(
        (d: { attendeeId: string }) => d.attendeeId === who.id,
      ),
    ).toBe(true);
  });

  test("refuses every write with the demo message", async () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      for (const path of [
        "/api/events",
        `/api/events/${id}/admin/ai-matching-runs`,
        `/api/events/${id}/attendees/bulk`,
        `/api/events/${id}/customization`,
        "/api/upload",
        "/api/stripe/create-payment-intent",
      ]) {
        const res = demoApiResponse(
          new Request(`http://localhost${path}`, { method, body: "{}" }),
        );
        expect(res.status).toBe(403);
        expect((await res.json()).message).toBe(DEMO_MESSAGE);
      }
    }
  });

  test("sign out is allowed and clears the cookie", () => {
    const res = demoApiResponse(
      new Request("http://localhost/api/account/signout", { method: "POST" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("max-age=0");
  });

  test("anything the demo does not cover is not found, never passed on", async () => {
    for (const path of [
      "/api/organizer/profile",
      "/api/organizer/sessions",
      "/api/events/not-a-demo-event",
      "/api/admin/events",
      "/api/cron/ai-matching",
    ]) {
      expect((await get(path)).status).toBe(404);
    }
  });
});

describe("what the demo answers", () => {
  test("only the dashboard's own API calls", () => {
    for (const path of [
      "/api/events",
      "/api/events/demo-founders/stats",
      "/api/matches",
      "/api/dreams",
      "/api/gives",
      "/api/organizer/profile",
      "/api/account/signout",
    ])
      expect(isDemoApiPath(path)).toBe(true);
  });

  test("never sign-in, joining, onboarding, webhooks or the cron", () => {
    for (const path of [
      "/api/account/signin",
      "/api/account/join",
      "/api/account/link",
      "/api/account/check",
      "/api/event/abc/public-join",
      "/api/onboarding/abc/complete",
      "/api/stripe/webhook",
      "/api/email/resend-webhook",
      "/api/cron/ai-matching",
      "/api/eventsfoo",
    ])
      expect(isDemoApiPath(path)).toBe(false);
  });

  test("an id that is a property of Object finds nothing", async () => {
    for (const id of [
      "constructor",
      "__proto__",
      "toString",
      "hasOwnProperty",
    ]) {
      expect((await get(`/api/events/${id}`)).status).toBe(404);
      expect((await get(`/api/events/${id}/attendees`)).status).toBe(404);
      expect((await json(`/api/matches?eventId=${id}`)).data).toEqual([]);
    }
  });
});

describe("the demo reaches nothing real", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("answering every demo screen makes no network call at all", async () => {
    // Any attempt to reach a database, OpenAI, email or anything else goes
    // through fetch. If the demo tried, this would throw.
    const attempted: string[] = [];
    vi.stubGlobal("fetch", (input: unknown) => {
      attempted.push(String(input));
      throw new Error("the demo must not make network calls");
    });
    const open = Object.values(demoOrganizerData()).find(
      (r) => r.event.status === "active",
    );
    if (!open) throw new Error("no open demo event");
    const id = open.event.id;
    for (const path of [
      "/api/events",
      "/api/events/organizer-stats",
      "/api/events/activity",
      `/api/events/${id}`,
      `/api/events/${id}/stats`,
      `/api/events/${id}/activity`,
      `/api/events/${id}/attendees`,
      `/api/events/${id}/admin/attendees`,
      `/api/events/${id}/admin/ai-suggestions`,
      `/api/events/${id}/matching-readiness`,
      `/api/matches?eventId=${id}`,
      `/api/dreams?eventId=${id}`,
      `/api/gives?eventId=${id}`,
    ])
      expect((await get(path)).status).toBe(200);
    expect(attempted).toEqual([]);
  });

  test("its code imports nothing that touches a database, a model, email or payments", () => {
    const forbidden =
      /from\s+["'][^"']*(supabase|openai|resend|nodemailer|stripe|upstash|auth\/person|lib\/services|lib\/clients|lib\/email)[^"']*["']/i;
    for (const file of ["mode.ts", "api.ts", "organizer-data.ts"]) {
      const source = readFileSync(
        new URL(`./${file}`, import.meta.url),
        "utf8",
      );
      const imports = source
        .split("\n")
        .filter(
          (line) => /^\s*import\s/.test(line) && !/^\s*import type/.test(line),
        );
      for (const line of imports)
        expect(forbidden.test(line), `${file}: ${line}`).toBe(false);
    }
  });
});
