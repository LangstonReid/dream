"use client";

/**
 * Zone D: the activity log.
 *
 * This is the widget that makes the dashboard feel inhabited rather than
 * reported on. Fixed height with its own scroll so it can hold a week of
 * traffic without pushing the page down.
 *
 * New rows never jump the list while the organizer is reading it: they queue
 * behind a "n new" pill instead.
 */

import { ArrowUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type ActivityRow,
  relativeTime,
  renderActivity,
} from "@/lib/organizer/activity";
import { trackOrg } from "@/lib/organizer/analytics";

export function ActivityCard({
  rows,
  eventId,
  live,
  height = 280,
  onOpenMatch,
  onOpenAttendee,
  footer,
  title = "Activity",
}: {
  rows: ActivityRow[];
  eventId: string;
  live: boolean;
  height?: number;
  onOpenMatch?: (matchId: string) => void;
  onOpenAttendee?: (attendeeId: string) => void;
  footer?: React.ReactNode;
  title?: string;
}): React.ReactElement {
  const [filter, setFilter] = useState<ActivityCategory | "all">("all");
  const [pending, setPending] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const knownCount = useRef(rows.length);

  const rendered = useMemo(() => renderActivity(rows), [rows]);
  const visible = useMemo(
    () =>
      filter === "all"
        ? rendered
        : rendered.filter((r) => r.category === filter),
    [rendered, filter],
  );

  // Rows that arrive while the organizer has scrolled down wait for a click.
  useEffect(() => {
    if (rows.length <= knownCount.current) {
      knownCount.current = rows.length;
      return;
    }
    const arrived = rows.length - knownCount.current;
    knownCount.current = rows.length;
    const scrolled = (scrollRef.current?.scrollTop ?? 0) > 8;
    if (scrolled) setPending((n) => n + arrived);
  }, [rows.length]);

  return (
    <section
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
      style={{ height }}
    >
      <header className="shrink-0 border-b border-border px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-heading">{title}</h2>
          {live && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-success-fg">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-success-fg opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success-fg" />
              </span>
              Live
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {ACTIVITY_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => {
                setFilter(category.id);
                trackOrg("org.activity_filter", {
                  event_id: eventId,
                  category: category.id,
                });
              }}
              className={[
                "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                filter === category.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-2 text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {category.label}
            </button>
          ))}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {pending > 0 && (
          <button
            type="button"
            onClick={() => {
              scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
              setPending(0);
            }}
            className="absolute left-1/2 top-2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-primary-foreground shadow-lg"
          >
            <ArrowUp size={12} />
            {pending} new
          </button>
        )}

        <div ref={scrollRef} className="h-full overflow-y-auto">
          {visible.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] leading-relaxed text-muted-foreground">
              Nothing yet. Activity appears here as attendees open invites,
              complete onboarding, and connect.
            </p>
          ) : (
            <ul className="divide-y divide-border/50">
              {visible.map((row) => {
                const clickable =
                  (row.matchId && onOpenMatch) ||
                  (row.attendeeId && onOpenAttendee);
                const content = (
                  <>
                    <Avatar
                      name={row.actor}
                      email=""
                      photoUrl={null}
                      size="sm"
                      className="h-6 w-6 shrink-0 text-[10px]"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13px] leading-none text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {row.actor}
                      </span>{" "}
                      {row.phrase}
                    </span>
                    <span className="shrink-0 text-[11px] text-text-faint">
                      {relativeTime(row.createdAt)}
                    </span>
                  </>
                );

                return (
                  <li key={row.id}>
                    {clickable ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (row.matchId && onOpenMatch)
                            onOpenMatch(row.matchId);
                          else if (row.attendeeId && onOpenAttendee)
                            onOpenAttendee(row.attendeeId);
                        }}
                        className="flex h-9 w-full items-center gap-2.5 px-5 text-left transition-colors hover:bg-hover"
                      >
                        {content}
                      </button>
                    ) : (
                      <div className="flex h-9 items-center gap-2.5 px-5">
                        {content}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {footer && (
        <footer className="shrink-0 border-t border-border px-5 py-2">
          {footer}
        </footer>
      )}
    </section>
  );
}
