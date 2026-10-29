import { NextResponse } from "next/server";

import { requirePerson } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";

/** Enough to cover a long history without sending the whole table. */
const PER_SIDE = 20;

interface Row {
  id: string;
  description: string;
  category: string | null;
  event_id: string | null;
  attendee_id: string | null;
}

/**
 * The signed-in person's saved Dreams and Gives, newest first, for the
 * "Bring these" step when an invited guest already has a Dream account.
 * Only the person's own rows are read, and the same sentence written for two
 * events is offered once.
 */
export async function GET(): Promise<NextResponse> {
  const auth = await requirePerson();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status },
    );
  }

  const admin = createAdminClient();

  // Entries written under an address nobody has proved are not this person's.
  const { data: pending } = await admin
    .from("event_attendees")
    .select("id")
    .eq("person_id", auth.person.id)
    .eq("email_verified", false)
    .returns<{ id: string }[]>();
  const pendingIds = new Set((pending ?? []).map((row) => row.id));

  const read = (table: "dreams" | "gives") =>
    admin
      .from(table)
      .select("id, description, category, event_id, attendee_id")
      .eq("person_id", auth.person.id)
      .order("created_at", { ascending: false })
      .limit(PER_SIDE * 2)
      .returns<Row[]>();

  const [dreams, gives] = await Promise.all([read("dreams"), read("gives")]);
  if (dreams.error || gives.error) {
    return NextResponse.json(
      { success: false, message: "Could not load your saved entries." },
      { status: 500 },
    );
  }

  const eventIds = [
    ...new Set(
      [...(dreams.data ?? []), ...(gives.data ?? [])]
        .map((row) => row.event_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const names = new Map<string, string>();
  if (eventIds.length > 0) {
    const { data: events } = await admin
      .from("events")
      .select("id, name")
      .in("id", eventIds);
    for (const event of events ?? []) names.set(event.id, event.name);
  }

  const distinct = (kind: "dream" | "give", rows: Row[] | null) => {
    const seen = new Set<string>();
    const out: Array<{
      id: string;
      kind: "dream" | "give";
      text: string;
      category: string | null;
      eventName: string | null;
    }> = [];
    for (const row of rows ?? []) {
      if (row.attendee_id && pendingIds.has(row.attendee_id)) continue;
      const key = row.description.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: row.id,
        kind,
        text: row.description,
        category: row.category,
        eventName: row.event_id ? (names.get(row.event_id) ?? null) : null,
      });
      if (out.length === PER_SIDE) break;
    }
    return out;
  };

  return NextResponse.json({
    success: true,
    data: {
      firstName:
        auth.person.display_name?.trim().split(/\s+/)[0] ??
        auth.person.email.split("@")[0],
      entries: [
        ...distinct("dream", dreams.data),
        ...distinct("give", gives.data),
      ],
    },
  });
}
