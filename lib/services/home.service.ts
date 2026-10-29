import { parseISO } from "date-fns";
import type { Person } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Everything the Dream Home needs, in one call. Scoped by person_id; the
 * person's event_attendees rows are the only bridge into event data.
 */

export type EventStatus = "upcoming" | "live" | "matching" | "wrapped";

export interface HomeEvent {
  id: string;
  attendeeId: string;
  name: string;
  organizerName: string;
  date: string | null;
  location: string | null;
  logoUrl: string | null;
  description: string | null;
  replyTo: string | null;
  joinedAt: string;
  onboarded: boolean;
  status: EventStatus;
  counts: { dreams: number; gives: number; matches: number };
}

export interface HomeMatch {
  id: string;
  eventId: string;
  eventName: string;
  otherName: string;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  status: string;
  acceptedByMe: boolean;
  acceptedByThem: boolean;
  unread: number;
  createdAt: string;
  /** Why this needs the person: accept, reply, or waiting on them. */
  reason: "accept" | "reply" | "introduced";
}

export interface HomeActivity {
  id: string;
  kind: string;
  eventName: string | null;
  organizerName: string | null;
  otherFirstName: string | null;
  createdAt: string;
}

export interface HomeEntry {
  id: string;
  kind: "dream" | "give";
  description: string;
  category: string | null;
  eventId: string | null;
  eventName: string | null;
  createdAt: string;
}

export interface HomeData {
  person: Person;
  firstName: string;
  events: HomeEvent[];
  /** Every active match across events, newest first. */
  matches: HomeMatch[];
  /** The subset that needs the person: accept, reply, or their turn. */
  waiting: HomeMatch[];
  activity: HomeActivity[];
  entries: HomeEntry[];
  totals: { dreams: number; gives: number; events: number };
  firstEvent: { id: string; name: string } | null;
  latestEvent: { id: string; name: string } | null;
}

function statusFor(
  eventDate: string | null,
  endsAt: string | null,
  recentMatchActivity: boolean,
): EventStatus {
  const now = Date.now();
  const end = endsAt ? new Date(endsAt).getTime() : null;
  const day = eventDate ? parseISO(eventDate).getTime() : null;
  const dayLength = 24 * 60 * 60 * 1000;
  if (end !== null) {
    if (end < now) return recentMatchActivity ? "matching" : "wrapped";
  } else if (day !== null && day + dayLength < now) {
    return recentMatchActivity ? "matching" : "wrapped";
  }
  if (day !== null && Math.abs(day - now) < dayLength) return "live";
  return "upcoming";
}

export async function loadHome(person: Person): Promise<HomeData> {
  const admin = createAdminClient();

  const { data: attendeeRows } = await admin
    .from("event_attendees")
    .select(
      "id, event_id, name, created_at, onboarding_completed, onboarding_completed_at",
    )
    .eq("person_id", person.id)
    // A typed address nobody has proved is not part of this person's account.
    .eq("email_verified", true)
    .order("created_at", { ascending: false });
  const attendees = attendeeRows ?? [];
  const attendeeIds = attendees.map((a) => a.id);
  const eventIds = [...new Set(attendees.map((a) => a.event_id))];

  const [
    eventsRes,
    dreamsRes,
    givesRes,
    matchesRes,
    activityRes,
    personDreams,
    personGives,
  ] = await Promise.all([
    eventIds.length
      ? admin
          .from("events")
          .select(
            "id, name, host_name, event_date, ends_at, location, logo_url, description, reply_to, organizer_id",
          )
          .in("id", eventIds)
      : Promise.resolve({ data: [] as never[] }),
    attendeeIds.length
      ? admin
          .from("dreams")
          .select(
            "id, attendee_id, event_id, description, category, created_at",
          )
          .in("attendee_id", attendeeIds)
      : Promise.resolve({ data: [] as never[] }),
    attendeeIds.length
      ? admin
          .from("gives")
          .select(
            "id, attendee_id, event_id, description, category, created_at",
          )
          .in("attendee_id", attendeeIds)
      : Promise.resolve({ data: [] as never[] }),
    attendeeIds.length
      ? admin
          .from("matches")
          .select(
            "id, event_id, attendee_a_id, attendee_b_id, status, accepted_by_a_at, accepted_by_b_at, created_at",
          )
          .or(
            `attendee_a_id.in.(${attendeeIds.join(",")}),attendee_b_id.in.(${attendeeIds.join(",")})`,
          )
          .not("status", "in", '("declined","deleted")')
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    admin
      .from("attendee_activity")
      .select("id, kind, event_id, other_first_name, created_at")
      .eq("person_id", person.id)
      // Activity about events that are not on this account stays out of it.
      .or(
        eventIds.length > 0
          ? `event_id.is.null,event_id.in.(${eventIds.join(",")})`
          : "event_id.is.null",
      )
      .order("created_at", { ascending: false })
      .limit(40),
    admin
      .from("dreams")
      .select("id, attendee_id, event_id, description, category, created_at")
      .eq("person_id", person.id)
      .is("event_id", null),
    admin
      .from("gives")
      .select("id, attendee_id, event_id, description, category, created_at")
      .eq("person_id", person.id)
      .is("event_id", null),
  ]);

  const events = (eventsRes.data ?? []) as Array<{
    id: string;
    name: string;
    host_name: string | null;
    event_date: string | null;
    ends_at: string | null;
    location: string | null;
    logo_url: string | null;
    description: string | null;
    reply_to: string | null;
    organizer_id: string;
  }>;
  const eventById = new Map(events.map((e) => [e.id, e]));

  const organizerIds = [...new Set(events.map((e) => e.organizer_id))];
  const { data: organizers } = organizerIds.length
    ? await admin
        .from("users_profiles")
        .select("id, name, email")
        .in("id", organizerIds)
    : { data: [] as Array<{ id: string; name: string | null; email: string }> };
  const organizerName = (eventId: string): string => {
    const ev = eventById.get(eventId);
    if (!ev) return "Your host";
    if (ev.host_name) return ev.host_name;
    const org = (organizers ?? []).find((o) => o.id === ev.organizer_id);
    return org?.name ?? org?.email ?? "Your host";
  };

  const matches = (matchesRes.data ?? []) as Array<{
    id: string;
    event_id: string;
    attendee_a_id: string | null;
    attendee_b_id: string | null;
    status: string;
    accepted_by_a_at: string | null;
    accepted_by_b_at: string | null;
    created_at: string;
  }>;
  const mine = new Set(attendeeIds);
  const otherIds = [
    ...new Set(
      matches
        .map((m) =>
          mine.has(m.attendee_a_id ?? "") ? m.attendee_b_id : m.attendee_a_id,
        )
        .filter((x): x is string => !!x),
    ),
  ];
  const [othersRes, otherProfilesRes, convRes] = await Promise.all([
    otherIds.length
      ? admin.from("event_attendees").select("id, name").in("id", otherIds)
      : Promise.resolve({ data: [] as never[] }),
    otherIds.length
      ? admin
          .from("attendee_profiles")
          .select("attendee_id, full_name, photo_url, occupation")
          .in("attendee_id", otherIds)
      : Promise.resolve({ data: [] as never[] }),
    matches.length
      ? admin
          .from("match_conversations")
          .select("id, match_id")
          .in(
            "match_id",
            matches.map((m) => m.id),
          )
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const others = new Map(
    ((othersRes.data ?? []) as Array<{ id: string; name: string }>).map((o) => [
      o.id,
      o,
    ]),
  );
  const otherProfiles = new Map(
    (
      (otherProfilesRes.data ?? []) as Array<{
        attendee_id: string;
        full_name: string;
        photo_url: string | null;
        occupation: string | null;
      }>
    ).map((p) => [p.attendee_id, p]),
  );
  const conversations = (convRes.data ?? []) as Array<{
    id: string;
    match_id: string;
  }>;

  // Unread: messages after my last read in each conversation.
  const unreadByMatch = new Map<string, number>();
  if (conversations.length) {
    const convIds = conversations.map((c) => c.id);
    const [readsRes, msgsRes] = await Promise.all([
      admin
        .from("match_message_reads")
        .select("conversation_id, attendee_id, last_read_at")
        .in("conversation_id", convIds)
        .in("attendee_id", attendeeIds),
      admin
        .from("match_messages")
        .select("conversation_id, match_id, sender_attendee_id, created_at")
        .in("conversation_id", convIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    const lastRead = new Map(
      (
        (readsRes.data ?? []) as Array<{
          conversation_id: string;
          last_read_at: string;
        }>
      ).map((r) => [r.conversation_id, new Date(r.last_read_at).getTime()]),
    );
    for (const m of (msgsRes.data ?? []) as Array<{
      conversation_id: string;
      match_id: string;
      sender_attendee_id: string;
      created_at: string;
    }>) {
      if (mine.has(m.sender_attendee_id)) continue;
      const seen = lastRead.get(m.conversation_id) ?? 0;
      if (new Date(m.created_at).getTime() > seen) {
        unreadByMatch.set(m.match_id, (unreadByMatch.get(m.match_id) ?? 0) + 1);
      }
    }
  }

  const homeMatches: HomeMatch[] = matches.map((m) => {
    const iAmA = mine.has(m.attendee_a_id ?? "");
    const otherId = (iAmA ? m.attendee_b_id : m.attendee_a_id) ?? "";
    const prof = otherProfiles.get(otherId);
    const acceptedByMe = iAmA ? !!m.accepted_by_a_at : !!m.accepted_by_b_at;
    const acceptedByThem = iAmA ? !!m.accepted_by_b_at : !!m.accepted_by_a_at;
    const unread = unreadByMatch.get(m.id) ?? 0;
    const reason: HomeMatch["reason"] =
      unread > 0 ? "reply" : !acceptedByMe ? "accept" : "introduced";
    return {
      id: m.id,
      eventId: m.event_id,
      eventName: eventById.get(m.event_id)?.name ?? "Event",
      otherName: prof?.full_name ?? others.get(otherId)?.name ?? "Someone",
      otherPhotoUrl: prof?.photo_url ?? null,
      otherOccupation: prof?.occupation ?? null,
      status: m.status,
      acceptedByMe,
      acceptedByThem,
      unread,
      createdAt: m.created_at,
      reason,
    };
  });
  const waiting = homeMatches
    .filter(
      (m) =>
        m.unread > 0 ||
        (!m.acceptedByMe &&
          ["notified", "pending", "accepted"].includes(m.status)),
    )
    .sort((a, b) => {
      const w = (x: HomeMatch) =>
        x.reason === "reply" ? 0 : x.reason === "accept" ? 1 : 2;
      return w(a) - w(b) || b.createdAt.localeCompare(a.createdAt);
    });

  const recentMatchEvents = new Set(
    matches
      .filter(
        (m) =>
          Date.now() - new Date(m.created_at).getTime() < 14 * 24 * 3600 * 1000,
      )
      .map((m) => m.event_id),
  );
  const dreams = (dreamsRes.data ?? []) as Array<{
    id: string;
    attendee_id: string | null;
    event_id: string | null;
    description: string;
    category: string | null;
    created_at: string;
  }>;
  const gives = (givesRes.data ?? []) as typeof dreams;

  const homeEvents: HomeEvent[] = attendees
    .map((a) => {
      const ev = eventById.get(a.event_id);
      if (!ev) return null;
      return {
        id: ev.id,
        attendeeId: a.id,
        name: ev.name,
        organizerName: organizerName(ev.id),
        date: ev.event_date,
        location: ev.location,
        logoUrl: ev.logo_url,
        description: ev.description,
        replyTo: ev.reply_to,
        joinedAt: a.onboarding_completed_at ?? a.created_at,
        onboarded: a.onboarding_completed,
        status: statusFor(
          ev.event_date,
          ev.ends_at,
          recentMatchEvents.has(ev.id),
        ),
        counts: {
          dreams: dreams.filter((d) => d.attendee_id === a.id).length,
          gives: gives.filter((g) => g.attendee_id === a.id).length,
          matches: homeMatches.filter((m) => m.eventId === ev.id).length,
        },
      } satisfies HomeEvent;
    })
    .filter((e): e is HomeEvent => e !== null);

  const activity: HomeActivity[] = (
    (activityRes.data ?? []) as Array<{
      id: string;
      kind: string;
      event_id: string | null;
      other_first_name: string | null;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    kind: row.kind,
    eventName: row.event_id
      ? (eventById.get(row.event_id)?.name ?? null)
      : null,
    organizerName: row.event_id ? organizerName(row.event_id) : null,
    otherFirstName: row.other_first_name,
    createdAt: row.created_at,
  }));

  const toEntry =
    (kind: "dream" | "give") =>
    (row: (typeof dreams)[number]): HomeEntry => ({
      id: row.id,
      kind,
      description: row.description,
      category: row.category,
      eventId: row.event_id,
      eventName: row.event_id
        ? (eventById.get(row.event_id)?.name ?? null)
        : null,
      createdAt: row.created_at,
    });
  const entries: HomeEntry[] = [
    ...dreams.map(toEntry("dream")),
    ...((personDreams.data ?? []) as typeof dreams).map(toEntry("dream")),
    ...gives.map(toEntry("give")),
    ...((personGives.data ?? []) as typeof dreams).map(toEntry("give")),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const firstEvent = person.first_event_id
    ? eventById.get(person.first_event_id)
    : undefined;
  const latestEvent = homeEvents[0] ?? null;

  return {
    person,
    firstName:
      person.display_name?.trim().split(/\s+/)[0] ??
      attendees[0]?.name?.split(/\s+/)[0] ??
      "there",
    events: homeEvents,
    matches: homeMatches,
    waiting,
    activity,
    entries,
    totals: {
      dreams: entries.filter((e) => e.kind === "dream").length,
      gives: entries.filter((e) => e.kind === "give").length,
      events: homeEvents.length,
    },
    firstEvent: firstEvent
      ? { id: firstEvent.id, name: firstEvent.name }
      : null,
    latestEvent: latestEvent
      ? { id: latestEvent.id, name: latestEvent.name }
      : null,
  };
}
