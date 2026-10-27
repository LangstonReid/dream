"use client";

/**
 * Analytics.
 *
 * Information gets more specific down the page: totals, then the funnel, then
 * charts, then the individuals behind them. Every figure comes from rows the
 * event already has; see `lib/organizer/event-analytics.ts`.
 */

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { Avatar } from "@/components/atoms/avatar";
import { Tooltip } from "@/components/atoms/tooltip";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useEvent, useEventStats } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import {
  buildFunnel,
  type FunnelStage,
  matchSeries,
  mostConnected,
  type SeriesMode,
  type SeriesRange,
  tierCounts,
} from "@/lib/organizer/event-analytics";
import { roleTextClass, TIER_META } from "@/lib/organizer/vocabulary";

function Tile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub: string;
}): React.ReactElement {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-text-faint">
        {label}
      </p>
      <p className="mt-1 text-[26px] font-bold leading-none tabular-nums text-heading">
        {value}
      </p>
      <p className="mt-1 text-[12px] text-muted-foreground">{sub}</p>
    </div>
  );
}

/** Each stage is a proportional bar, with the share of the stage before it. */
function Funnel({ stages }: { stages: FunnelStage[] }): React.ReactElement {
  const top = Math.max(...stages.map((s) => s.count), 1);
  return (
    <section className="rounded-lg border border-border bg-surface px-5 py-4">
      <h2 className="text-[13px] font-bold text-heading">
        Where attendees are
      </h2>
      <div className="mt-3 flex items-end gap-1.5">
        {stages.map((stage, i) => {
          const previous = stages[i - 1];
          const conversion =
            previous && previous.count > 0
              ? Math.round((stage.count / previous.count) * 100)
              : null;
          return (
            <div key={stage.label} className="flex flex-1 items-end gap-1.5">
              <div className="flex-1">
                <span className="block text-[11px] font-medium text-muted-foreground">
                  {stage.label}
                </span>
                <span className="mt-1 block text-[20px] font-bold leading-none tabular-nums text-heading">
                  {stage.count}
                </span>
                <span
                  className="mt-1.5 block rounded-sm bg-primary"
                  style={{
                    height: 10,
                    width: `${Math.max(8, (stage.count / top) * 100)}%`,
                  }}
                />
              </div>
              {conversion !== null && (
                <span className="mb-1 shrink-0 text-[11px] tabular-nums text-text-faint">
                  {conversion}%
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MatchesOverTime({
  matches,
}: {
  matches: Parameters<typeof matchSeries>[0];
}): React.ReactElement {
  const [range, setRange] = useState<SeriesRange>("30");
  const [mode, setMode] = useState<SeriesMode>("cumulative");

  const series = useMemo(
    () => matchSeries(matches, range, mode),
    [matches, range, mode],
  );

  const top = Math.max(...series.map((point) => point.count), 1);
  const width = 100;
  const height = 100;
  const path = series
    .map((point, i) => {
      const x = (i / Math.max(series.length - 1, 1)) * width;
      const y = height - (point.count / top) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  const controlClass =
    "rounded-sm border border-border bg-surface px-2 py-1 text-[12px] text-foreground focus:border-primary focus:outline-none";
  const first = series[0];
  const last = series[series.length - 1];

  return (
    <section className="rounded-lg border border-border bg-surface px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13px] font-bold text-heading">
          Matches over time
        </h2>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Range"
            value={range}
            onChange={(e) => setRange(e.target.value as SeriesRange)}
            className={controlClass}
          >
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="all">All</option>
          </select>
          <select
            aria-label="Mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as SeriesMode)}
            className={controlClass}
          >
            <option value="cumulative">Cumulative</option>
            <option value="daily">Per day</option>
          </select>
        </div>
      </div>

      <div className="relative mt-3 h-[132px]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`Matches ${mode === "daily" ? "per day" : "cumulative"} over ${series.length} days, ending at ${last?.count ?? 0}`}
        >
          <title>Matches over time</title>
          {[0, 0.5, 1].map((fraction) => (
            <line
              key={fraction}
              x1={0}
              x2={width}
              y1={height * fraction}
              y2={height * fraction}
              stroke="var(--border)"
              strokeWidth={0.4}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={path}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Hover targets sit above the svg so any day can be read at any height. */}
        <div className="absolute inset-0 flex">
          {series.map((point) => (
            <Tooltip
              key={point.day}
              label={`${format(parseISO(point.day), "MMM d")}: ${point.count}`}
              className="h-full flex-1"
            >
              <span className="block h-full w-full transition-colors hover:bg-primary/5" />
            </Tooltip>
          ))}
        </div>
      </div>

      <div className="mt-1 flex justify-between text-[11px] text-text-faint">
        <span>{first && format(parseISO(first.day), "MMM d")}</span>
        <span>{last && format(parseISO(last.day), "MMM d")}</span>
      </div>
    </section>
  );
}

function MatchQuality({ scores }: { scores: number[] }): React.ReactElement {
  const counts = tierCounts(scores);
  const total = scores.length || 1;
  const top = Math.max(...counts.map((c) => c.count), 1);

  return (
    <section className="rounded-lg border border-border bg-surface px-5 py-4">
      <h2 className="text-[13px] font-bold text-heading">Match quality</h2>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        Scores of the suggestions currently on offer.
      </p>
      <ul className="mt-3 space-y-2">
        {counts.map(({ tier, count }) => (
          <li key={tier} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-[12px] font-medium text-muted-foreground">
              {TIER_META[tier].label}
            </span>
            <span className="h-4 flex-1 overflow-hidden rounded-sm bg-surface-2">
              <span
                className="block h-full rounded-sm"
                style={{
                  // Empty tiers keep a hairline so the scale stays honest.
                  width: `${Math.max(1, (count / top) * 100)}%`,
                  backgroundColor: TIER_META[tier].barVar,
                }}
              />
            </span>
            <span className="w-16 shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">
              {count} ({Math.round((count / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AnalyticsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading, isError } = useEvent(id);
  const { data: stats } = useEventStats(id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: matches = [] } = useMatchesByEvent(id);
  const { data: dreams = [] } = useDreamsByEvent(id);
  const { data: gives = [] } = useGivesByEvent(id);
  const [scores, setScores] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function loadScores() {
      try {
        const res = await fetch(`/api/events/${id}/admin/ai-suggestions`);
        const json = (await res.json()) as {
          success: boolean;
          data?: AISuggestion[];
        };
        if (!cancelled) {
          setScores(
            json.success
              ? (json.data ?? []).map((s) => s.helpfulnessScore)
              : [],
          );
        }
      } catch {
        if (!cancelled) setScores([]);
      }
    }
    void loadScores();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const funnel = useMemo(
    () => buildFunnel(attendees, matches),
    [attendees, matches],
  );
  const topThree = useMemo(
    () => mostConnected(attendees, matches, dreams, gives),
    [attendees, matches, dreams, gives],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-16 border-b border-border bg-surface" />
        <div className="mx-auto max-w-[1440px] p-8">
          <div className="h-[560px] rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }
  if (isError || !event) notFound();

  const attendeeCount = attendees.length;
  const complete = funnel[1].count;
  const dreamCount = stats?.dreamsSubmitted ?? 0;
  const giveCount = stats?.givesOffered ?? 0;
  const perPerson = (total: number) =>
    complete > 0 ? (total / complete).toFixed(1) : "0";

  return (
    <div className="min-h-screen bg-background">
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        status={event.status}
        activeTab="analytics"
      />

      <main className="mx-auto max-w-[1440px] space-y-3 p-4 sm:p-6 lg:p-8">
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <Tile
            label="Attendees"
            value={attendeeCount}
            sub={
              event.attendeeCap
                ? `of ${event.attendeeCap.toLocaleString()} capacity`
                : "No capacity set"
            }
          />
          <Tile
            label="Matches made"
            value={stats?.matchesCreated ?? 0}
            sub={`${stats?.connectionsMade ?? 0} connections made`}
          />
          <Tile
            label="Dreams shared"
            value={dreamCount}
            sub={`${perPerson(dreamCount)} per attendee`}
          />
          <Tile
            label="Gives shared"
            value={giveCount}
            sub={`${perPerson(giveCount)} per attendee`}
          />
          <Tile
            label="Onboarding completion"
            value={
              attendeeCount > 0
                ? `${Math.round((complete / attendeeCount) * 100)}%`
                : "0%"
            }
            sub={`${complete} of ${attendeeCount} invited`}
          />
        </div>

        <Funnel stages={funnel} />

        <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
          <MatchesOverTime matches={matches} />
          <MatchQuality scores={scores} />
        </div>

        <section>
          <h2 className="mb-2 text-[13px] font-bold text-heading">
            Most connected
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {topThree.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Nobody has been matched yet.
              </p>
            ) : (
              topThree.map((person, i) => (
                <Link
                  key={person.attendee.id}
                  href={`/dashboard/events/${id}/members`}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-left transition-colors hover:border-primary"
                >
                  <span className="text-[13px] font-bold tabular-nums text-text-faint">
                    {i + 1}
                  </span>
                  <Avatar
                    name={person.attendee.name}
                    email={person.attendee.email}
                    photoUrl={person.attendee.photoUrl}
                    size="md"
                    className="shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-foreground">
                      {person.attendee.name}
                    </span>
                    <span className="block text-[12px] text-muted-foreground">
                      {person.matches}{" "}
                      {person.matches === 1 ? "match" : "matches"},{" "}
                      {person.connections}{" "}
                      {person.connections === 1 ? "connection" : "connections"}
                    </span>
                    {person.role && (
                      <span
                        className={`block text-[12px] font-semibold ${roleTextClass(person.role)}`}
                      >
                        Mostly{" "}
                        {person.role === "maker"
                          ? "dream making"
                          : "dream catching"}
                      </span>
                    )}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
