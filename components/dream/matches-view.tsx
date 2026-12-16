import Link from "next/link";

import { home } from "@/lib/copy/home";
import { matchHref } from "@/lib/home-links";
import type { HomeData, HomeMatch } from "@/lib/services/home.service";
import { Avatar } from "./home-view";
import { SectionLabel } from "./primitives";

function statusLine(m: HomeMatch): string {
  if (m.status === "unlocked") return "Introduced";
  if (m.acceptedByMe && !m.acceptedByThem)
    return `Waiting on ${m.otherName.split(" ")[0]}`;
  if (!m.acceptedByMe && m.acceptedByThem)
    return `${m.otherName.split(" ")[0]} accepted. Your turn.`;
  if (m.status === "declined") return "Declined";
  return "A match to accept";
}

/**
 * Every match across events, with an event filter. Shared by the real page and
 * the demo, which differ only in where the links lead.
 */
export function MatchesView({
  data,
  filter,
  base,
  demo,
}: {
  data: HomeData;
  filter?: string;
  base: string;
  demo: boolean;
}): React.ReactElement {
  const list = data.matches.filter((m) => !filter || m.eventId === filter);

  return (
    <>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.nav.matches}
      </h1>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={base + "/matches"}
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
            href={`${base}/matches?event=${e.id}`}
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
          <ul data-tour="member-matches" className="grid gap-3 md:grid-cols-2">
            {list.map((m) => (
              <li key={m.id}>
                <Link
                  href={matchHref(base, demo, m)}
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
    </>
  );
}
