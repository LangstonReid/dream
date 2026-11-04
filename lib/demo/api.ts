/**
 * Answers `/api/*` requests during the organizer demo, from sample data.
 *
 * The proxy calls this instead of running the real route, so nothing here may
 * reach a database, a session, OpenAI, email, storage or Stripe. Reads are
 * answered from `organizer-data.ts`; every other kind of request is refused
 * with the demo message. Anything the demo does not cover answers "not part of
 * the demo", which the dashboard shows as an empty state.
 */

import { NextResponse } from "next/server";

import { DEMO_MESSAGE, endDemoCookie } from "./mode";
import {
  demoEventActivity,
  demoOrganizerActivity,
  demoOrganizerData,
  demoOrganizerStats,
  demoReadiness,
  demoStats,
  demoSuggestions,
} from "./organizer-data";

const ok = (data: unknown): NextResponse =>
  NextResponse.json({ data, success: true });

const refuse = (status: number, message: string): NextResponse =>
  NextResponse.json({ data: null, success: false, message }, { status });

/**
 * The API paths the dashboard calls. Only these are answered from sample data.
 * Everything else, such as sign-in, joining an event, the attendee routes and
 * the webhooks, is never answered by the demo, so a stale demo cookie cannot
 * stand in the way of a real sign-in or an invite.
 */
const DEMO_API_PREFIXES = [
  "/api/events",
  "/api/matches",
  "/api/dreams",
  "/api/gives",
  "/api/organizer",
  "/api/account/signout",
];

export function isDemoApiPath(pathname: string): boolean {
  return DEMO_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function demoApiResponse(request: Request): NextResponse {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/\/+$/, "");

  // Leaving the demo is the one write allowed: it only clears the cookie.
  if (method === "POST" && path === "/api/account/signout") {
    const res = NextResponse.json({ success: true });
    res.headers.append("Set-Cookie", endDemoCookie());
    return res;
  }
  if (method !== "GET" && method !== "HEAD") return refuse(403, DEMO_MESSAGE);

  const all = demoOrganizerData();
  const events = Object.values(all);
  const part = path.split("/").filter(Boolean); // ["api", "events", id, ...]

  if (part[1] === "events") {
    if (part.length === 2) return ok(events.map((r) => r.event));
    if (part[2] === "organizer-stats") return ok(demoOrganizerStats(all));
    if (part[2] === "activity") return ok(demoOrganizerActivity(all));

    // An own-property lookup: an id like "constructor" must not find the
    // object's own methods.
    const roster = Object.hasOwn(all, part[2]) ? all[part[2]] : undefined;
    if (!roster) return refuse(404, "Not part of the demo.");
    const rest = part.slice(3).join("/");
    if (rest === "") return ok(roster.event);
    if (rest === "stats") return ok(demoStats(roster));
    if (rest === "activity") return ok(demoEventActivity(roster));
    if (rest === "matching-readiness") return ok(demoReadiness(roster));
    if (rest === "admin/ai-suggestions") return ok(demoSuggestions(roster));
    if (rest === "admin/needs-manual-match") return ok([]);
    if (rest === "demographics")
      return ok({ responded: 0, race: [], age: [], location: [] });
    if (rest === "customization") return ok(null);
    if (rest === "attendees") return ok(roster.attendees);
    if (rest === "admin/attendees")
      return ok(
        roster.attendees.map((attendee) => ({
          attendee,
          dreams: roster.dreams.filter((d) => d.attendeeId === attendee.id),
          gives: roster.gives.filter((g) => g.attendeeId === attendee.id),
        })),
      );
    if (rest === "admin/matches/email-statuses") return ok({});
    if (rest === "admin/manual-matching-data")
      return ok({ dreams: [], gives: [], blockedPairs: [] });
    if (part[3] === "attendees" && part.length === 5) {
      const attendee = roster.attendees.find((a) => a.id === part[4]);
      if (!attendee) return refuse(404, "Not part of the demo.");
      const index = Number(attendee.id.split("-a")[1]);
      return ok({
        attendee,
        profile: {
          occupation: PROFILE_OCCUPATION[index] ?? "",
          personalLink: null,
          photoUrl: null,
        },
        dreams: roster.dreams.filter((d) => d.attendeeId === attendee.id),
        gives: roster.gives.filter((g) => g.attendeeId === attendee.id),
      });
    }
    return refuse(404, "Not part of the demo.");
  }

  const eventId = url.searchParams.get("eventId");
  const roster =
    eventId && Object.hasOwn(all, eventId) ? all[eventId] : undefined;
  if (part[1] === "matches" && part.length === 2)
    return ok(roster ? roster.matches : []);
  if (part[1] === "dreams" && part.length === 2)
    return ok(roster ? roster.dreams : []);
  if (part[1] === "gives" && part.length === 2)
    return ok(roster ? roster.gives : []);

  return refuse(404, "Not part of the demo.");
}

/** Occupations by the attendee's number, for the attendee detail. */
const PROFILE_OCCUPATION = [
  "Product designer",
  "Engineering lead",
  "Seed investor",
  "Community lead",
  "Operations manager",
  "Hospital technology advisor",
  "Enterprise sales lead",
  "Founder",
  "Growth marketer",
  "Data scientist",
  "Angel investor",
  "Chief of staff",
  "Backend engineer",
  "Fundraising adviser",
  "Founder",
  "Brand designer",
  "Recruiter",
  "Partnerships manager",
  "Product manager",
  "Operator",
  "Founder",
  "Researcher",
  "Mentor",
  "Event producer",
];
