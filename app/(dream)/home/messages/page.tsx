import Link from "next/link";
import { redirect } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { Avatar } from "@/components/dream/home-view";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { home } from "@/lib/copy/home";
import { loadHome } from "@/lib/services/home.service";
import { createAdminClient } from "@/lib/supabase/admin";

/** One inbox across events: every introduced match, unread first. */
export default async function HomeMessagesPage(): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home/messages");
  const [data, roles] = await Promise.all([
    loadHome(auth.person),
    resolveRoles(auth.userId, auth.person.email),
  ]);

  const admin = createAdminClient();
  const attendeeIds = data.events.map((e) => e.attendeeId);
  const { data: unlocked } = attendeeIds.length
    ? await admin
        .from("matches")
        .select("id, event_id, attendee_a_id, attendee_b_id, created_at")
        .or(
          `attendee_a_id.in.(${attendeeIds.join(",")}),attendee_b_id.in.(${attendeeIds.join(",")})`,
        )
        .eq("status", "unlocked")
        .order("created_at", { ascending: false })
    : { data: [] as never[] };
  const rows = (unlocked ?? []) as Array<{
    id: string;
    event_id: string;
    attendee_a_id: string | null;
    attendee_b_id: string | null;
    created_at: string;
  }>;
  const mine = new Set(attendeeIds);
  const otherIds = rows
    .map((r) =>
      mine.has(r.attendee_a_id ?? "") ? r.attendee_b_id : r.attendee_a_id,
    )
    .filter((x): x is string => !!x);
  const { data: profiles } = otherIds.length
    ? await admin
        .from("attendee_profiles")
        .select("attendee_id, full_name, photo_url")
        .in("attendee_id", otherIds)
    : { data: [] as never[] };
  const { data: names } = otherIds.length
    ? await admin.from("event_attendees").select("id, name").in("id", otherIds)
    : { data: [] as never[] };
  const profileMap = new Map(
    (
      profiles as Array<{
        attendee_id: string;
        full_name: string;
        photo_url: string | null;
      }>
    ).map((p) => [p.attendee_id, p]),
  );
  const nameMap = new Map(
    (names as Array<{ id: string; name: string }>).map((n) => [n.id, n.name]),
  );
  const unreadMap = new Map(data.waiting.map((w) => [w.id, w.unread]));
  const eventName = new Map(data.events.map((e) => [e.id, e.name]));

  const conversations = rows
    .map((r) => {
      const otherId =
        (mine.has(r.attendee_a_id ?? "") ? r.attendee_b_id : r.attendee_a_id) ??
        "";
      const p = profileMap.get(otherId);
      return {
        id: r.id,
        eventId: r.event_id,
        eventName: eventName.get(r.event_id) ?? "Event",
        name: p?.full_name ?? nameMap.get(otherId) ?? "Someone",
        photo: p?.photo_url ?? null,
        unread: unreadMap.get(r.id) ?? 0,
      };
    })
    .sort((a, b) => b.unread - a.unread);

  return (
    <HomeShell firstName={data.firstName} isOrganizer={roles.organizer}>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.nav.messages}
      </h1>
      {conversations.length === 0 ? (
        <p className="mt-6 text-[14px] text-text-dim">
          Conversations open once you and a match have both accepted.
        </p>
      ) : (
        <ul className="mt-6 flex flex-col divide-y divide-border border border-border bg-surface">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link
                href={`/home/events/${c.eventId}?tab=messages&match=${c.id}`}
                className="flex items-center gap-4 p-4 no-underline hover:bg-hover"
              >
                <Avatar name={c.name} url={c.photo} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold text-foreground">
                    {c.name}
                  </p>
                  <p className="dream-label mt-0.5 truncate">{c.eventName}</p>
                </div>
                {c.unread > 0 ? (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">
                    {c.unread}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HomeShell>
  );
}
