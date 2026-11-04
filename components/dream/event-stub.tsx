import Link from "next/link";

import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";
import { eventHref } from "@/lib/home-links";
import type { HomeEvent } from "@/lib/services/home.service";
import { useHomeBase } from "./home-base";

const STATUS_LABEL: Record<HomeEvent["status"], string> = {
  open: home.status.open,
  matching: home.status.matching,
  closed: home.status.closed,
};

/** The date an event was created, the only date it shows (FR-EVT-3). */
export function formatCreatedDate(createdAt: string | null): string | null {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * The ticket. 220 by 128, perforated left edge, status stamp rotated 6°.
 * Hover lifts it 2px. Click opens the event's page inside Home.
 */
export function EventStub({
  event,
  latest = false,
  settle = false,
}: {
  event: HomeEvent;
  latest?: boolean;
  settle?: boolean;
}): React.ReactElement {
  const { base, demo } = useHomeBase();
  const created = formatCreatedDate(event.createdAt);
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      <span
        className="dream-label h-[14px]"
        style={{ color: latest ? "var(--theme)" : "transparent" }}
      >
        {home.events.latest}
      </span>
      <Link
        href={eventHref(base, demo, event.id)}
        className={[
          "dream-stub flex h-[128px] w-[220px] flex-col justify-between p-3 pl-5 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          settle ? "dream-settle" : "",
        ].join(" ")}
      >
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.12em] text-foreground">
            {event.name}
          </p>
          <p className="truncate text-[13px] text-text-faint">
            {event.organizerName}
          </p>
          <p className="truncate text-[13px] text-text-faint">
            {[
              created ? fill(home.events.created, { date: created }) : null,
              event.location,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex items-end justify-between gap-2">
          <p className="text-[11px] tabular-nums text-text-dim">
            {event.counts.dreams} dreams&nbsp;&nbsp;{event.counts.gives}{" "}
            gives&nbsp;&nbsp;
            {event.counts.matches} matches
          </p>
          <span className="dream-stamp" style={{ color: "var(--theme)" }}>
            {STATUS_LABEL[event.status]}
          </span>
        </div>
      </Link>
    </div>
  );
}

/** The dashed promise that always closes the row. Not a button. */
export function NextEventStub(): React.ReactElement {
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      <span className="dream-label h-[14px] text-transparent">.</span>
      <div className="flex h-[128px] w-[220px] items-center justify-center border border-dashed border-border-strong p-4 text-center text-[13px] text-text-faint">
        {home.events.next}
      </div>
    </div>
  );
}
