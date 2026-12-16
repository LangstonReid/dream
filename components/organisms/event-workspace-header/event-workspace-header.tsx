"use client";

import { format, parseISO } from "date-fns";
import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { eventWorkspace as copy } from "@/lib/copy/organizer-shell";
import { useEventStats } from "@/lib/hooks/use-events";
import { resolveStatus, STATUS_META } from "@/lib/organizer/vocabulary";
import type { Event } from "@/types/entities";

const eyebrow =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

/** The event's logo, or its first letter on Dream purple. */
function EventMark({ event }: { event: Event }): React.ReactElement {
  if (event.logoUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: organizer-uploaded logo URL
      <img
        src={event.logoUrl}
        alt=""
        className="h-[52px] w-[52px] shrink-0 rounded-full border border-border bg-surface object-contain"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-primary font-display text-[22px] text-primary-foreground"
    >
      {event.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function JoinLink({ eventId }: { eventId: string }): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  // The origin is only known in the browser.
  useEffect(() => setOrigin(window.location.origin), []);
  const path = `/event/${eventId}/join`;
  const url = `${origin}${path}`;

  return (
    <div
      data-tour="join-link"
      className="min-w-0 border-t border-border pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 lg:w-[370px] lg:shrink-0"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrow}>{copy.joinLink}</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {copy.joinHint}
          </p>
        </div>
        <button
          type="button"
          aria-label={copy.copyLabel}
          onClick={() => {
            navigator.clipboard?.writeText(url).catch(() => undefined);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          }}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-hover"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? copy.copied : copy.copy}
        </button>
      </div>
      <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span
          title={url}
          className="min-w-0 flex-1 truncate font-mono text-[12px] text-muted-foreground"
        >
          {url || path}
        </span>
        <Link
          href={path}
          target="_blank"
          className="shrink-0 text-[12px] font-medium text-primary underline-offset-4 hover:underline"
        >
          {copy.preview}
        </Link>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}): React.ReactElement {
  return (
    <div className="border border-border bg-surface p-5 lg:p-6">
      <p className={eyebrow}>{label}</p>
      <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.02em] text-heading tabular-nums">
        {value === undefined ? "…" : value.toLocaleString("en-US")}
      </p>
    </div>
  );
}

/**
 * The top of every event page on large screens, laid out like the
 * live.dream.inc event workspace: the event's mark, status, name and host,
 * the join link beside them, and on the overview four headline numbers.
 * Phones and tablets keep the compact sticky header.
 */
export function EventWorkspaceHeader({
  event,
  showStats,
}: {
  event: Event;
  showStats: boolean;
}): React.ReactElement {
  const { data: stats } = useEventStats(showStats ? event.id : undefined);
  const status = STATUS_META[resolveStatus(event.status)].label;
  const meta = [
    status,
    copy.created(format(parseISO(event.createdAt), "MMM d, yyyy")),
    event.location,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      data-tour="event-header"
      className="mx-auto hidden max-w-[1440px] px-8 pt-10 lg:block"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <EventMark event={event} />
          <div className="min-w-0">
            <p className={eyebrow}>{meta}</p>
            <h1 className="mt-2 font-display text-[36px] leading-[1.1] text-heading">
              {event.name}
            </h1>
            {event.hostName ? (
              <p className="mt-1 text-[14px] text-muted-foreground">
                {copy.hostedBy(event.hostName)}
              </p>
            ) : null}
          </div>
        </div>
        <JoinLink eventId={event.id} />
      </div>

      {showStats ? (
        <div
          data-tour="event-stats"
          className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4"
        >
          <Stat label={copy.stats.attendees} value={event.attendeeCount} />
          <Stat label={copy.stats.matches} value={stats?.matchesCreated} />
          <Stat label={copy.stats.accepted} value={stats?.acceptances} />
          <Stat label={copy.stats.waiting} value={stats?.pendingSuggestions} />
        </div>
      ) : null}
    </section>
  );
}
