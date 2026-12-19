"use client";

/**
 * Analytics: a report an organizer can read in a minute and share as it is.
 *
 * It opens with the story in one paragraph and four numbers, then answers four
 * questions, each with a sentence that says what the chart means: are people
 * getting introduced, what does the room want and offer, what are people
 * working toward, and is the room still active. It ends with who made it
 * happen and how this room compares with the organizer's others.
 *
 * Every figure comes from rows the event already has; see
 * `lib/organizer/room-report.ts`.
 */

import { Check, Copy, Printer } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useMemo, useState } from "react";

import {
  ActivityChart,
  AskCards,
  BalanceChart,
  CompareBars,
  type CompareRow,
  FunnelBars,
  Helpers,
  Section,
  Stat,
  WaitingList,
} from "@/components/organisms/room-report/room-report";
import { analytics as copy } from "@/lib/copy/analytics";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useAuth } from "@/lib/hooks/use-auth";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import {
  useEvent,
  useEventsByOrganizer,
  useOrganizerEventStats,
} from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import {
  activitySeries,
  biggestGaps,
  recentChange,
  roomSummary,
  topAsks,
  topHelpers,
  waitingForIntro,
  wantsAndOffers,
} from "@/lib/organizer/room-report";

export default function AnalyticsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: event, isLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: matches = [] } = useMatchesByEvent(id);
  const { data: dreams = [] } = useDreamsByEvent(id);
  const { data: gives = [] } = useGivesByEvent(id);
  const { data: allEvents = [] } = useEventsByOrganizer(user?.id);
  const { data: statsByEvent } = useOrganizerEventStats(user?.id);
  const [copied, setCopied] = useState(false);

  const summary = useMemo(
    () => roomSummary(attendees, matches, dreams, gives),
    [attendees, matches, dreams, gives],
  );
  const balance = useMemo(() => wantsAndOffers(dreams, gives), [dreams, gives]);
  const gaps = useMemo(() => biggestGaps(balance), [balance]);
  const asks = useMemo(() => topAsks(dreams, attendees), [dreams, attendees]);
  const activity = useMemo(() => activitySeries(matches), [matches]);
  const change = useMemo(() => recentChange(matches), [matches]);
  const helpers = useMemo(
    () => topHelpers(attendees, matches, gives),
    [attendees, matches, gives],
  );
  const waiting = useMemo(
    () => waitingForIntro(attendees, matches),
    [attendees, matches],
  );

  const compare = useMemo<CompareRow[]>(
    () =>
      allEvents
        .filter((e) => e.attendeeCount > 0)
        .map((e) => {
          const said =
            e.id === id
              ? summary.accepted
              : (statsByEvent?.[e.id]?.connectionsMade ?? 0);
          const people = e.id === id ? summary.joined : e.attendeeCount;
          return {
            id: e.id,
            name: e.name,
            people,
            perHundred: people > 0 ? (said / people) * 100 : 0,
            current: e.id === id,
          };
        })
        .sort((a, b) => b.perHundred - a.perHundred),
    [allEvents, statsByEvent, id, summary],
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1180px] p-4 sm:p-8">
        <div className="h-[560px] border border-border bg-surface motion-safe:animate-pulse" />
      </div>
    );
  }
  if (isError || !event) notFound();

  const topWant =
    [...balance]
      .filter((b) => b.category !== "Other")
      .sort((a, b) => b.dreams - a.dreams)[0]?.category ?? null;
  const topOffer =
    [...balance]
      .filter((b) => b.category !== "Other")
      .sort((a, b) => b.gives - a.gives)[0]?.category ?? null;

  const sentence = copy.headline.sentence({
    event: event.name,
    joined: summary.joined,
    dreams: summary.dreams,
    gives: summary.gives,
    introduced: summary.introduced,
    bothAccepted: summary.bothAccepted,
    topWant,
    topOffer,
  });
  const rate =
    summary.acceptanceRate === null
      ? copy.headline.rateNone
      : `${Math.round(summary.acceptanceRate * 100)}%`;

  const funnel = [
    { label: copy.funnel.steps.joined, count: summary.joined },
    { label: copy.funnel.steps.shared, count: summary.shared },
    { label: copy.funnel.steps.introduced, count: summary.introduced },
    { label: copy.funnel.steps.connected, count: summary.connected },
  ];
  let gap: { from: string; to: string; people: number } | null = null;
  for (let i = 1; i < funnel.length; i += 1) {
    const people = funnel[i - 1].count - funnel[i].count;
    if (!gap || people > gap.people)
      gap = { from: funnel[i - 1].label, to: funnel[i].label, people };
  }

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(
        copy.summaryText({
          event: event.name,
          sentence,
          joined: summary.joined,
          introduced: summary.introduced,
          connected: summary.connected,
          rate,
        }),
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard blocked: nothing to do. */
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <main
        data-room-report=""
        className="mx-auto max-w-[1180px] space-y-5 p-4 sm:p-6 lg:p-8"
      >
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[34px] leading-[1.1] text-heading">
              {copy.title}
            </h1>
            <p className="mt-1 text-[14px] text-text-dim">{copy.subtitle}</p>
          </div>
          <div className="room-report-hide-print flex gap-2">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-[13px] font-medium text-foreground hover:bg-hover"
            >
              {copied ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <Copy size={15} aria-hidden="true" />
              )}
              {copied ? copy.actions.copied : copy.actions.copy}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground hover:opacity-90"
            >
              <Printer size={15} aria-hidden="true" />
              {copy.actions.print}
            </button>
          </div>
        </header>

        <section className="room-report-section border border-border bg-surface p-5 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            {copy.headline.eyebrow}
          </p>
          <p className="mt-3 max-w-[64ch] font-display text-[22px] leading-[1.4] text-heading sm:text-[26px]">
            {sentence}
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={copy.headline.stats.joined.label}
              value={summary.joined.toLocaleString("en-US")}
              hint={copy.headline.stats.joined.hint}
            />
            <Stat
              label={copy.headline.stats.introduced.label}
              value={summary.introduced.toLocaleString("en-US")}
              share={copy.pct(summary.introduced, summary.joined)}
              hint={copy.headline.stats.introduced.hint}
            />
            <Stat
              label={copy.headline.stats.connected.label}
              value={summary.connected.toLocaleString("en-US")}
              share={copy.pct(summary.connected, summary.joined)}
              hint={copy.headline.stats.connected.hint}
            />
            <Stat
              label={copy.headline.stats.rate.label}
              value={rate}
              hint={copy.headline.stats.rate.hint}
            />
          </div>
        </section>

        <Section
          eyebrow={copy.funnel.eyebrow}
          title={copy.funnel.title}
          insight={copy.funnel.insight(gap)}
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
            <FunnelBars rows={funnel} total={summary.joined} />
            <WaitingList people={waiting} eventId={id} />
          </div>
        </Section>

        <Section
          eyebrow={copy.balance.eyebrow}
          title={copy.balance.title}
          insight={copy.balance.insight(gaps.short, gaps.surplus)}
        >
          <BalanceChart rows={balance} />
        </Section>

        <Section
          eyebrow={copy.asks.eyebrow}
          title={copy.asks.title}
          insight={copy.asks.insight(asks[0] ?? null)}
        >
          <AskCards asks={asks} />
        </Section>

        <Section
          eyebrow={copy.activity.eyebrow}
          title={copy.activity.title}
          insight={copy.activity.insight(change.current, change.previous, 7)}
        >
          <ActivityChart series={activity} />
        </Section>

        <div className="grid gap-5 lg:grid-cols-2">
          <Section
            eyebrow={copy.people.eyebrow}
            title={copy.people.helpersTitle}
            insight={copy.people.helpersHint}
          >
            <Helpers helpers={helpers} />
          </Section>
          {compare.length > 1 ? (
            <Section
              eyebrow={copy.compare.eyebrow}
              title={copy.compare.title}
              insight={copy.compare.hint}
            >
              <CompareBars rows={compare} />
            </Section>
          ) : null}
        </div>
      </main>
    </div>
  );
}
