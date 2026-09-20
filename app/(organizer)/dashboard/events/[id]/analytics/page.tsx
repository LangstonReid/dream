"use client";

import { format, parseISO } from "date-fns";
import {
  Calendar,
  CircleDot,
  Clock,
  Link as LinkIcon,
  Users,
} from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import type { EventDemographics } from "@/app/api/events/[id]/demographics/route";
import { EventQuickStats } from "@/components/molecules/event-quick-stats/event-quick-stats";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import {
  useEvent,
  useEventDemographics,
  useEventStats,
} from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import type { Attendee, Dream, Give, Match } from "@/types/entities";

type MatchFilter = "all" | "accepted" | "pending";
type ThemeTerm = {
  label: string;
  count: number;
  size: "large" | "medium" | "small";
};
type CandidateRow = {
  id: string;
  nameA: string;
  nameB: string;
  subtitle: string;
  reason: string;
  score: number | null;
  status: "Accepted" | "Pending" | "Notified" | "Unlocked";
};

const stopWords = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "can",
  "for",
  "from",
  "have",
  "help",
  "into",
  "looking",
  "need",
  "offer",
  "someone",
  "that",
  "the",
  "their",
  "this",
  "through",
  "want",
  "who",
  "with",
  "your",
]);

function statValue(value: number | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "--";
}

function eventStatusLabel(status: string): string {
  if (status === "active") return "Published";
  if (status === "archived") return "Archived";
  return "Draft";
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

function buildTerms(items: Array<Dream | Give>): ThemeTerm[] {
  const counts = new Map<string, number>();

  for (const item of items) {
    const structuredTerms = [item.category ?? "", ...item.tags].filter(
      (term) => term.trim().length > 0,
    );

    for (const term of structuredTerms) {
      const key = normalizeText(term);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    for (const rawWord of item.description.match(
      /[a-zA-Z0-9][a-zA-Z0-9-]{2,}/g,
    ) ?? []) {
      const key = normalizeText(rawWord);
      if (stopWords.has(key)) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([label, count], index) => ({
      label: titleCase(label),
      count,
      size: index < 2 ? "large" : index < 5 ? "medium" : "small",
    }));
}

function buildTimeline(matches: Match[]) {
  const liveMatches = matches
    .filter((match) => match.status !== "deleted")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

  const grouped = new Map<string, number>();
  for (const match of liveMatches) {
    const key = format(new Date(match.createdAt), "MMM d");
    grouped.set(key, (grouped.get(key) ?? 0) + 1);
  }

  let cumulative = 0;
  return Array.from(grouped.entries())
    .map(([label, count]) => {
      cumulative += count;
      return { label, value: cumulative };
    })
    .slice(-7);
}

function matchStatusLabel(status: Match["status"]): CandidateRow["status"] {
  if (status === "accepted") return "Accepted";
  if (status === "unlocked") return "Unlocked";
  if (status === "notified") return "Notified";
  return "Pending";
}

function buildCandidateRows(
  suggestions: AISuggestion[],
  matches: Match[],
  attendeeMap: Map<string, Attendee>,
): CandidateRow[] {
  const suggestionRows: CandidateRow[] = suggestions.map((suggestion) => ({
    id: `suggestion-${suggestion.id}`,
    nameA: suggestion.attendeeBName,
    nameB: suggestion.attendeeAName,
    subtitle: suggestion.triggeringLens
      .split(/[-_]/)
      .filter(Boolean)
      .map((part) => titleCase(part))
      .join(" + "),
    reason: suggestion.oneLineExplanation || suggestion.reasoning,
    score: Math.round(suggestion.helpfulnessScore),
    status: "Pending",
  }));

  const matchRows: CandidateRow[] = matches
    .filter((match) => match.status !== "deleted")
    .map((match) => {
      const attendeeA = match.attendeeAId
        ? attendeeMap.get(match.attendeeAId)
        : null;
      const attendeeB = match.attendeeBId
        ? attendeeMap.get(match.attendeeBId)
        : null;
      return {
        id: `match-${match.id}`,
        nameA: attendeeA?.name ?? "Attendee",
        nameB: attendeeB?.name ?? "Attendee",
        subtitle: "Event match",
        reason:
          match.whySentence ??
          match.draftText ??
          match.generatedEmailSubject ??
          "Match created for this event.",
        score: null,
        status: matchStatusLabel(match.status),
      };
    });

  return [...suggestionRows, ...matchRows].sort(
    (a, b) => (b.score ?? -1) - (a.score ?? -1),
  );
}

export default function EventAnalyticsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const [greeting, setGreeting] = useState("Good morning");
  const {
    data: event,
    isLoading: eventLoading,
    isError,
    refetch: refetchEvent,
  } = useEvent(id);
  const {
    data: attendees = [],
    isLoading: attendeesLoading,
    refetch: refetchAttendees,
  } = useAttendees(id);
  const { data: stats, refetch: refetchStats } = useEventStats(id);
  const { data: demographics } = useEventDemographics(id);
  const { data: dreams = [], refetch: refetchDreams } = useDreamsByEvent(id);
  const { data: gives = [], refetch: refetchGives } = useGivesByEvent(id);
  const {
    data: matches = [],
    isLoading: matchesLoading,
    refetch: refetchMatches,
  } = useMatchesByEvent(id);
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);
  const [matchFilter, setMatchFilter] = useState<MatchFilter>("all");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSuggestions() {
      try {
        const response = await fetch(`/api/events/${id}/admin/ai-suggestions`);
        const json = (await response.json()) as {
          success: boolean;
          data?: AISuggestion[];
        };
        if (!cancelled && json.success) {
          setAiSuggestions(json.data ?? []);
        }
      } catch {
        if (!cancelled) setAiSuggestions([]);
      }
    }

    loadSuggestions();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const attendeeMap = useMemo(
    () => new Map(attendees.map((attendee) => [attendee.id, attendee])),
    [attendees],
  );

  const acceptRate = percent(
    stats?.acceptances ?? 0,
    stats?.matchesCreated ?? 0,
  );

  const eventDateLabel = event?.eventDate
    ? format(parseISO(event.eventDate), "MMMM d, yyyy")
    : "Date not set";

  const shortEventDate = event?.eventDate
    ? format(parseISO(event.eventDate), "MMM d, yyyy")
    : "Date not set";

  const timeline = useMemo(() => buildTimeline(matches), [matches]);
  const dreamTerms = useMemo(() => buildTerms(dreams), [dreams]);
  const giveTerms = useMemo(() => buildTerms(gives), [gives]);

  const qualityBuckets = useMemo(() => {
    const buckets = [
      { label: "Score 90-100", count: 0 },
      { label: "Score 80-89", count: 0 },
      { label: "Score 70-79", count: 0 },
      { label: "Score < 70", count: 0 },
    ];

    for (const suggestion of aiSuggestions) {
      const score = suggestion.helpfulnessScore;
      if (score >= 90) buckets[0].count += 1;
      else if (score >= 80) buckets[1].count += 1;
      else if (score >= 70) buckets[2].count += 1;
      else buckets[3].count += 1;
    }

    return buckets;
  }, [aiSuggestions]);

  const candidateRows = useMemo(
    () => buildCandidateRows(aiSuggestions, matches, attendeeMap),
    [aiSuggestions, matches, attendeeMap],
  );

  const filteredCandidates = useMemo(() => {
    let filteredRows = candidateRows;

    if (matchFilter === "accepted") {
      filteredRows = candidateRows.filter(
        (row) => row.status === "Accepted" || row.status === "Unlocked",
      );
    } else if (matchFilter === "pending") {
      filteredRows = candidateRows.filter(
        (row) => row.status === "Pending" || row.status === "Notified",
      );
    }

    return filteredRows.slice(0, 8);
  }, [candidateRows, matchFilter]);

  const mostConnected = useMemo(() => {
    const counts = new Map<string, number>();
    for (const match of matches) {
      if (match.status === "deleted") continue;
      if (match.attendeeAId) {
        counts.set(match.attendeeAId, (counts.get(match.attendeeAId) ?? 0) + 1);
      }
      if (match.attendeeBId) {
        counts.set(match.attendeeBId, (counts.get(match.attendeeBId) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .map(([attendeeId, count]) => ({
        attendee: attendeeMap.get(attendeeId),
        count,
      }))
      .filter((row): row is { attendee: Attendee; count: number } =>
        Boolean(row.attendee),
      )
      .sort(
        (a, b) =>
          b.count - a.count || a.attendee.name.localeCompare(b.attendee.name),
      )
      .slice(0, 4);
  }, [matches, attendeeMap]);

  function handleRefresh() {
    refetchEvent();
    refetchAttendees();
    refetchStats();
    refetchDreams();
    refetchGives();
    refetchMatches();
    toast.success("Analytics refreshed.");
  }

  if (eventLoading && !event) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-[1320px] animate-pulse space-y-5">
          <div className="h-20 rounded-lg bg-surface-2" />
          <div className="h-44 rounded-lg bg-surface-2" />
          <div className="grid gap-4 md:grid-cols-4">
            <div className="h-28 rounded-lg bg-surface-2" />
            <div className="h-28 rounded-lg bg-surface-2" />
            <div className="h-28 rounded-lg bg-surface-2" />
            <div className="h-28 rounded-lg bg-surface-2" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  if (attendeesLoading || matchesLoading) {
    return (
      <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-background pb-12">
        <OrganizerEventHeader
          eventId={id}
          eventName={event.name}
          eventDateLabel={
            event.eventDate
              ? format(parseISO(event.eventDate), "MMMM d, yyyy")
              : "Date not set"
          }
          status={event.status}
          activeTab="analytics"
          backHref={`/dashboard/events/${id}`}
        />

        <main className="mx-auto grid w-full max-w-full gap-5 px-4 py-5 sm:px-6 lg:px-8 2xl:max-w-[1320px]">
          <div className="animate-pulse space-y-5">
            <div className="h-20 rounded-lg bg-surface-2" />
            <div className="h-44 rounded-lg bg-surface-2" />
            <div className="grid gap-4 md:grid-cols-4">
              <div className="h-28 rounded-lg bg-surface-2" />
              <div className="h-28 rounded-lg bg-surface-2" />
              <div className="h-28 rounded-lg bg-surface-2" />
              <div className="h-28 rounded-lg bg-surface-2" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  const maxTimelineValue = Math.max(...timeline.map((item) => item.value), 1);
  const maxQualityCount = Math.max(
    ...qualityBuckets.map((bucket) => bucket.count),
    1,
  );

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-background pb-12">
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        eventDateLabel={eventDateLabel}
        status={event.status}
        activeTab="analytics"
        backHref={`/dashboard/events/${id}`}
      />

      <main className="mx-auto grid w-full max-w-full gap-5 px-4 py-5 sm:px-6 lg:px-8 2xl:max-w-[1320px] 2xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 space-y-5">
          <section className="space-y-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Analytics · {event.name}
                </p>
                <h2 className="mt-2 flex items-center gap-2 text-2xl font-extrabold leading-tight tracking-normal text-heading sm:text-[32px]">
                  {greeting}
                  <Users size={20} className="text-primary" />
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  Your event has{" "}
                  <span className="font-semibold text-foreground">
                    {statValue(stats?.matchesCreated)}
                  </span>{" "}
                  matches live. {attendees.length.toLocaleString()} attendees,{" "}
                  {statValue(stats?.contactReveals)} intros completed,{" "}
                  {acceptRate}% accept rate.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 xl:justify-end">
                <span className="inline-flex items-center gap-2 rounded-full bg-success-bg px-3 py-1.5 text-xs font-semibold text-success-fg">
                  <CircleDot size={12} fill="currentColor" />
                  {eventStatusLabel(event.status)}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground">
                  <Calendar size={13} />
                  {shortEventDate}
                  {event.location ? ` · ${event.location}` : ""}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <AnalyticsStatCard
                label="Attendees"
                value={attendees.length.toLocaleString()}
                note={`${statValue(stats?.invitesSent)} invites sent`}
                tone="peach"
              />
              <AnalyticsStatCard
                label="Matches"
                value={statValue(stats?.matchesCreated)}
                note={`${acceptRate}% accept rate`}
                tone="neutral"
              />
              <AnalyticsStatCard
                label="Intros"
                value={statValue(stats?.contactReveals)}
                note="contacts revealed"
                tone="green"
              />
              <AnalyticsStatCard
                label="Accepts"
                value={`${acceptRate}%`}
                note={`${statValue(stats?.acceptances)} accepted`}
                tone="white"
              />
            </div>
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(260px,0.9fr)_minmax(220px,0.7fr)]">
            <div className="rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-semibold text-foreground">
                Matches over time
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Cumulative from real match creation dates
              </p>
              {timeline.length === 0 ? (
                <EmptyCard message="No matches created yet." />
              ) : (
                <div className="mt-6 min-w-0">
                  <div className="flex h-40 w-full min-w-0 items-end gap-2">
                    {timeline.map((item) => (
                      <div
                        key={item.label}
                        className="flex min-w-0 flex-1 basis-0 flex-col items-center gap-2"
                      >
                        <span className="text-xs font-semibold text-foreground">
                          {item.value}
                        </span>
                        <div
                          className="w-full rounded-t-md bg-primary"
                          style={{
                            height: `${Math.max(10, (item.value / maxTimelineValue) * 108)}px`,
                          }}
                        />
                        <span className="max-w-full truncate text-[11px] text-muted-foreground sm:text-xs">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-semibold text-foreground">
                Match quality
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Suggestion score distribution
              </p>
              {aiSuggestions.length === 0 ? (
                <EmptyCard message="No scored suggestions yet." />
              ) : (
                <div className="mt-6 space-y-4">
                  {qualityBuckets.map((bucket) => (
                    <div key={bucket.label} className="space-y-2">
                      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                        <span>{bucket.label}</span>
                        <span>{bucket.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${(bucket.count / maxQualityCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-semibold text-foreground">Signals</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Backend-backed event activity
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3 xl:block xl:space-y-3">
                <SignalCard
                  icon={Users}
                  label="Invitations"
                  value={statValue(stats?.invitesSent)}
                />
                <SignalCard
                  icon={LinkIcon}
                  label="Contacts unlocked"
                  value={statValue(stats?.contactsUnlocked)}
                />
                <SignalCard
                  icon={Clock}
                  label="Suggestions waiting"
                  value={statValue(stats?.pendingSuggestions)}
                />
              </div>
            </div>
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <ThemeCard
              title="What people are dreaming"
              subtitle="Top themes across attendee dreams"
              terms={dreamTerms}
              empty="No dream themes yet."
            />
            <ThemeCard
              title="What people can give"
              subtitle="Top themes across attendee gives"
              terms={giveTerms}
              empty="No give themes yet."
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.75fr)]">
            <div className="overflow-hidden rounded-lg border border-border-strong bg-surface shadow-sm">
              <div className="flex flex-col gap-3 border-b border-border-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    Top match candidates
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    AI scores shown where available
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    ["all", "All"],
                    ["accepted", "Accepted"],
                    ["pending", "Pending"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMatchFilter(value as MatchFilter)}
                      className={[
                        "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                        matchFilter === value
                          ? "bg-primary text-white"
                          : "bg-surface-3 text-muted-foreground hover:text-foreground",
                      ].join(" ")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredCandidates.length === 0 ? (
                <div className="p-8">
                  <EmptyCard message="No match candidates in this filter." />
                </div>
              ) : (
                <div className="divide-y divide-border-strong">
                  {filteredCandidates.map((row) => (
                    <CandidateRow key={row.id} row={row} />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-semibold text-foreground">
                Most connected
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Attendees with the most matches
              </p>
              {mostConnected.length === 0 ? (
                <EmptyCard message="No connected attendees yet." />
              ) : (
                <div className="mt-4 space-y-2.5">
                  {mostConnected.map((row, index) => (
                    <div
                      key={row.attendee.id}
                      className="flex flex-col items-start gap-3 rounded-lg border border-border-strong bg-surface-2 p-2.5 sm:flex-row sm:items-center"
                    >
                      <span className="w-7 text-sm font-semibold text-muted-foreground">
                        #{index + 1}
                      </span>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c1845a] text-xs font-bold text-white">
                        {initials(row.attendee.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">
                          {row.attendee.name}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">
                          {row.attendee.email}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-sm font-semibold text-white">
                        {row.count} matches
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
            <h3 className="text-lg font-semibold text-foreground">
              Who is in the room
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Optional questions attendees answered while joining. Totals only,
              never individual answers. Groups smaller than five are shown as
              Other.
            </p>
            {!demographics || demographics.responded === 0 ? (
              <EmptyCard message="No one has answered the optional questions yet." />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <DemographicsColumn
                  title="Background"
                  buckets={demographics.race}
                  total={demographics.responded}
                />
                <DemographicsColumn
                  title="Age"
                  buckets={demographics.age}
                  total={demographics.responded}
                />
                <DemographicsColumn
                  title="Location"
                  buckets={demographics.location}
                  total={demographics.responded}
                />
              </div>
            )}
          </section>
        </div>

        <EventQuickStats
          className="2xl:sticky 2xl:top-[120px]"
          onRefresh={handleRefresh}
          items={[
            { label: "Attendees", value: attendees.length.toLocaleString() },
            { label: "Matches", value: statValue(stats?.matchesCreated) },
            { label: "Dreams", value: statValue(stats?.dreamsSubmitted) },
            { label: "Gives", value: statValue(stats?.givesOffered) },
          ]}
        />
      </main>
    </div>
  );
}

function AnalyticsStatCard({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone: "peach" | "neutral" | "green" | "white";
}): React.ReactElement {
  const tones = {
    peach: "bg-warning-bg",
    neutral: "bg-surface-2",
    green: "bg-success-bg",
    white: "bg-surface",
  };

  return (
    <div
      className={[
        "relative overflow-hidden rounded-lg border border-border-strong p-4 shadow-sm",
        tones[tone],
      ].join(" ")}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        {label}
      </p>
      <p className="mt-2 text-3xl font-extrabold leading-none text-heading sm:text-4xl">
        {value}
      </p>
      <p className="mt-2 text-xs font-medium text-muted-foreground">{note}</p>
      <Users
        className="absolute bottom-2.5 right-3 text-border-strong"
        size={36}
      />
    </div>
  );
}

function SignalCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}): React.ReactElement {
  return (
    <div className="rounded-lg border border-border-strong bg-surface-2 p-3">
      <Icon size={17} className="text-primary" />
      <p className="mt-2 text-2xl font-extrabold text-heading">{value}</p>
      <p className="mt-1 text-xs font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

function ThemeCard({
  title,
  subtitle,
  terms,
  empty,
}: {
  title: string;
  subtitle: string;
  terms: ThemeTerm[];
  empty: string;
}): React.ReactElement {
  return (
    <div className="min-h-[210px] rounded-lg border border-border-strong bg-surface p-4 shadow-sm sm:p-5">
      <h3 className="flex items-center gap-1 text-lg font-semibold text-foreground">
        {title}
        <Users size={15} className="text-primary" />
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      {terms.length === 0 ? (
        <EmptyCard message={empty} />
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {terms.map((term) => (
            <span
              key={term.label}
              className={[
                "rounded-full border border-border-strong bg-surface-2 px-3 py-1.5 leading-none shadow-[0_1px_0_rgba(0,0,0,0.02)]",
                term.size === "large"
                  ? "text-xl font-bold text-heading sm:text-2xl"
                  : term.size === "medium"
                    ? "text-base font-semibold text-text-dim"
                    : "text-xs font-semibold text-muted-foreground",
              ].join(" ")}
              title={`${term.count} ${term.count === 1 ? "mention" : "mentions"}`}
            >
              {term.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function CandidateRow({ row }: { row: CandidateRow }): React.ReactElement {
  const isAccepted = row.status === "Accepted" || row.status === "Unlocked";

  return (
    <div className="grid gap-3 p-4 md:grid-cols-[minmax(180px,0.8fr)_minmax(0,1fr)_auto] md:items-center">
      <div className="flex items-center gap-3">
        <div className="flex -space-x-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c1845a] text-[11px] font-bold text-white ring-2 ring-surface">
            {initials(row.nameA)}
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a99ca1] text-[11px] font-bold text-white ring-2 ring-surface">
            {initials(row.nameB)}
          </div>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {row.nameA} & {row.nameB}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {row.subtitle}
          </p>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {row.reason}
      </p>
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <span
          className={[
            "flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold",
            row.score === null
              ? "bg-surface-3 text-muted-foreground"
              : row.score >= 90
                ? "bg-success-bg text-success-fg"
                : "bg-warning-bg text-warning-fg",
          ].join(" ")}
        >
          {row.score ?? "--"}
        </span>
        <span
          className={[
            "rounded-md px-2.5 py-1 text-xs font-semibold",
            isAccepted
              ? "bg-success-bg text-success-fg"
              : "bg-warning-bg text-warning-fg",
          ].join(" ")}
        >
          {row.status}
        </span>
      </div>
    </div>
  );
}

function DemographicsColumn({
  title,
  buckets,
  total,
}: {
  title: string;
  buckets: EventDemographics["race"];
  total: number;
}): React.ReactElement {
  return (
    <div className="rounded-lg border border-border-strong bg-surface-2 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <ul className="mt-3 space-y-2">
        {buckets.map((bucket) => {
          const share =
            total > 0 ? Math.round((bucket.count / total) * 100) : 0;
          return (
            <li key={bucket.value} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-foreground">{bucket.value}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {bucket.count} ({share}%)
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-surface">
                <div
                  className="h-1.5 rounded-full bg-primary"
                  style={{ width: `${share}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EmptyCard({ message }: { message: string }): React.ReactElement {
  return (
    <div className="mt-5 flex min-h-24 items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-2 px-4 text-center text-sm italic text-muted-foreground">
      {message}
    </div>
  );
}
