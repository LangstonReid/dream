import Link from "next/link";
import { redirect } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { Avatar } from "@/components/dream/home-view";
import { SectionLabel } from "@/components/dream/primitives";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { home } from "@/lib/copy/home";
import { type HomeMatch, loadHome } from "@/lib/services/home.service";

interface PageProps {
  searchParams: Promise<{ event?: string }>;
}

function statusLine(m: HomeMatch): string {
  if (m.status === "unlocked") return "Introduced";
  if (m.acceptedByMe && !m.acceptedByThem)
    return `Waiting on ${m.otherName.split(" ")[0]}`;
  if (!m.acceptedByMe && m.acceptedByThem)
    return `${m.otherName.split(" ")[0]} accepted. Your turn.`;
  if (m.status === "declined") return "Declined";
  return "A match to accept";
}

/** Every match across events, with an event filter. */
export default async function HomeMatchesPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home/matches");
  const { event: filter } = await searchParams;
  const [data, roles] = await Promise.all([
    loadHome(auth.person),
    resolveRoles(auth.userId, auth.person.email),
  ]);

  const list = data.matches.filter((m) => !filter || m.eventId === filter);

  return (
    <HomeShell firstName={data.firstName} isOrganizer={roles.organizer}>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.nav.matches}
      </h1>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/home/matches"
          className={[
            "rounded-full border px-3 py-1 text-[13px] font-medium no-underline",
            !filter
              ? "border-primary bg-primary-tint text-primary"
              : "border-border text-text-dim",
          ].join(" ")}
        >
          All
        </Link>
        {data.events.map((e) => (
          <Link
            key={e.id}
            href={`/home/matches?event=${e.id}`}
            className={[
              "rounded-full border px-3 py-1 text-[13px] font-medium no-underline",
              filter === e.id
                ? "border-primary bg-primary-tint text-primary"
                : "border-border text-text-dim",
            ].join(" ")}
          >
            {e.name} <span className="text-text-faint">{e.counts.matches}</span>
          </Link>
        ))}
      </div>

      <div className="mt-8">
        <SectionLabel>
          {list.length} {list.length === 1 ? "match" : "matches"}
        </SectionLabel>
        {list.length === 0 ? (
          <p className="text-[14px] text-text-dim">
            {home.waiting.empty_generic}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {list.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/home/events/${m.eventId}?tab=matches&match=${m.id}`}
                  className="flex items-center gap-4 border border-border bg-surface p-4 no-underline hover:bg-hover"
                >
                  <Avatar name={m.otherName} url={m.otherPhotoUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="dream-label mb-1 truncate">{m.eventName}</p>
                    <p className="truncate text-[16px] font-semibold text-foreground">
                      {m.otherName}
                    </p>
                    <p className="truncate text-[13px] text-text-dim">
                      {m.otherOccupation ? `${m.otherOccupation} · ` : ""}
                      {statusLine(m)}
                    </p>
                  </div>
                  {m.unread > 0 ? (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">
                      {m.unread}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </HomeShell>
  );
}
