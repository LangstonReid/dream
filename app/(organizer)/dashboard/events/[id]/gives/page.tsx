"use client";

import { format, parseISO } from "date-fns";
import { Check, Heart, Search } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EventQuickStats } from "@/components/molecules/event-quick-stats/event-quick-stats";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useEvent, useEventStats } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import type { Give } from "@/types/entities";

type SortMode = "frequency" | "recent" | "matched";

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
]);

function statValue(value: number | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "--";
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

function buildGiveTerms(gives: Give[]) {
  const counts = new Map<string, number>();

  for (const give of gives) {
    const structuredTerms = [give.category ?? "", ...give.tags].filter(
      (term) => term.trim().length > 0,
    );

    for (const term of structuredTerms) {
      const key = normalizeText(term);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    for (const rawWord of give.description.match(
      /[a-zA-Z0-9][a-zA-Z0-9-]{2,}/g,
    ) ?? []) {
      const key = normalizeText(rawWord);
      if (stopWords.has(key)) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const allTerms = Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );

  return {
    uniqueCount: allTerms.length,
    terms: allTerms.slice(0, 12).map(([label, count], index) => ({
      label: titleCase(label),
      count,
      size: index < 2 ? "large" : index < 5 ? "medium" : "small",
    })),
  };
}

export default function EventGivesPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const {
    data: event,
    isLoading: eventLoading,
    isError,
    refetch: refetchEvent,
  } = useEvent(id);
  const {
    data: gives = [],
    isLoading: givesLoading,
    refetch: refetchGives,
  } = useGivesByEvent(id);
  const { data: attendees = [], refetch: refetchAttendees } = useAttendees(id);
  const { data: stats, refetch: refetchStats } = useEventStats(id);
  const {
    data: matches = [],
    isLoading: matchesLoading,
    refetch: refetchMatches,
  } = useMatchesByEvent(id);

  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("frequency");

  const attendeeMap = useMemo(
    () => Object.fromEntries(attendees.map((a) => [a.id, a])),
    [attendees],
  );

  const matchedGiveIds = useMemo(() => {
    const ids = new Set<string>();
    for (const match of matches) {
      if (match.giveId && match.status !== "deleted") ids.add(match.giveId);
    }
    return ids;
  }, [matches]);

  const giveFrequency = useMemo(() => {
    const counts = new Map<string, number>();
    for (const give of gives) {
      const key = normalizeText(give.description);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [gives]);

  const giveMatchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const match of matches) {
      if (!match.giveId || match.status === "deleted") continue;
      counts.set(match.giveId, (counts.get(match.giveId) ?? 0) + 1);
    }
    return counts;
  }, [matches]);

  const { terms: giveTerms, uniqueCount } = useMemo(
    () => buildGiveTerms(gives),
    [gives],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = gives.filter((give) => {
      const attendee = give.attendeeId ? attendeeMap[give.attendeeId] : null;
      return (
        !q ||
        give.description.toLowerCase().includes(q) ||
        (give.category ?? "").toLowerCase().includes(q) ||
        give.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (attendee?.name ?? "").toLowerCase().includes(q) ||
        (attendee?.email ?? "").toLowerCase().includes(q)
      );
    });

    return [...rows].sort((a, b) => {
      if (sortMode === "recent") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      if (sortMode === "matched") {
        return (
          (giveMatchCounts.get(b.id) ?? 0) - (giveMatchCounts.get(a.id) ?? 0)
        );
      }
      return (
        (giveFrequency.get(normalizeText(b.description)) ?? 0) -
          (giveFrequency.get(normalizeText(a.description)) ?? 0) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, [gives, search, attendeeMap, sortMode, giveFrequency, giveMatchCounts]);

  function handleRefresh() {
    refetchEvent();
    refetchGives();
    refetchAttendees();
    refetchStats();
    refetchMatches();
    toast.success("Gives refreshed.");
  }

  if (eventLoading && !event) {
    return (
      <div className="mx-auto max-w-5xl animate-pulse space-y-5">
        <div className="h-20 rounded-lg bg-surface-2" />
        <div className="h-56 rounded-lg bg-surface-2" />
        <div className="h-72 rounded-lg bg-surface-2" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  if (givesLoading || matchesLoading) {
    return (
      <div className="min-h-screen w-full min-w-0 bg-background pb-12">
        <OrganizerEventHeader
          eventId={id}
          eventName={event.name}
          eventDateLabel={
            event.eventDate
              ? format(parseISO(event.eventDate), "MMMM d, yyyy")
              : "Date not set"
          }
          status={event.status}
          activeTab="gives"
          backHref={`/dashboard/events/${id}`}
        />

        <main className="mx-auto w-full max-w-[1320px] px-5 py-6 sm:px-8">
          <div className="animate-pulse space-y-5">
            <div className="h-20 rounded-lg bg-surface-2" />
            <div className="h-56 rounded-lg bg-surface-2" />
            <div className="h-72 rounded-lg bg-surface-2" />
          </div>
        </main>
      </div>
    );
  }

  const eventDateLabel = event.eventDate
    ? format(parseISO(event.eventDate), "MMMM d, yyyy")
    : "Date not set";

  return (
    <div className="min-h-screen w-full min-w-0 bg-background pb-12">
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        eventDateLabel={eventDateLabel}
        status={event.status}
        activeTab="gives"
        backHref={`/dashboard/events/${id}`}
      />

      <main className="mx-auto grid w-full max-w-[1320px] gap-6 px-5 py-6 sm:px-8 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-lg border border-border-strong bg-surface-2 p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Heart size={16} className="text-primary" />
                <h2 className="text-xl font-semibold text-foreground">
                  All Gives Submitted
                </h2>
              </div>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {gives.length.toLocaleString()} Total
              </span>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {matchedGiveIds.size.toLocaleString()} Matched
              </span>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {uniqueCount.toLocaleString()} Unique Terms
              </span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              A living picture of what this room can offer.
            </p>
          </section>

          <section className="min-h-[220px] rounded-lg border border-border-strong bg-surface p-5 shadow-sm sm:p-7">
            {giveTerms.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                <Heart size={28} className="opacity-35" />
                <p className="text-sm italic">No give themes yet.</p>
                <p className="max-w-md text-xs">
                  Themes will appear here from submitted give categories, tags,
                  and descriptions.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {giveTerms.map((term) => (
                  <span
                    key={term.label}
                    className={[
                      "rounded-full border border-border-strong bg-surface-2 px-4 py-2 leading-none shadow-[0_1px_0_rgba(0,0,0,0.02)]",
                      term.size === "large"
                        ? "text-[30px] font-normal text-primary sm:text-[38px]"
                        : term.size === "medium"
                          ? "text-xl font-normal text-heading"
                          : "text-base font-normal text-muted-foreground",
                    ].join(" ")}
                    title={`${term.count} ${term.count === 1 ? "mention" : "mentions"}`}
                  >
                    {term.label}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[430px]">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gives..."
                className="min-h-14 w-full rounded-sm border border-border-strong bg-surface pl-11 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
              />
            </div>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="min-h-14 w-full rounded-sm border border-border-strong bg-surface px-4 text-sm font-medium text-foreground outline-none transition-colors focus:border-primary lg:w-[190px]"
            >
              <option value="frequency">Sort: Frequency</option>
              <option value="recent">Sort: Most recent</option>
              <option value="matched">Sort: Matched</option>
            </select>
          </section>

          <section className="space-y-3">
            {gives.length === 0 ? (
              <EmptyGiveState />
            ) : filtered.length === 0 ? (
              <div className="rounded-lg border border-border-strong bg-surface px-5 py-12 text-center text-sm italic text-muted-foreground">
                No gives match your search.
              </div>
            ) : (
              filtered.map((give) => {
                const attendee = give.attendeeId
                  ? attendeeMap[give.attendeeId]
                  : null;
                const matchCount = giveMatchCounts.get(give.id) ?? 0;
                const frequency =
                  giveFrequency.get(normalizeText(give.description)) ?? 1;

                return (
                  <GiveRow
                    key={give.id}
                    give={give}
                    attendeeName={attendee?.name ?? "Unknown attendee"}
                    matched={matchCount > 0}
                    matchCount={matchCount}
                    frequency={frequency}
                  />
                );
              })
            )}
          </section>
        </div>

        <EventQuickStats
          className="xl:sticky xl:top-[120px]"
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

function GiveRow({
  give,
  attendeeName,
  matched,
  matchCount,
  frequency,
}: {
  give: Give;
  attendeeName: string;
  matched: boolean;
  matchCount: number;
  frequency: number;
}): React.ReactElement {
  return (
    <article
      className={[
        "flex flex-col gap-4 rounded-lg border border-border-strong bg-surface px-4 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5",
        matched ? "bg-success-bg" : "bg-surface",
      ].join(" ")}
    >
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-base font-semibold text-foreground">
          {give.description}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Submitted by {attendeeName} on{" "}
          {format(new Date(give.createdAt), "MMM d, yyyy")}
        </p>
        {(give.category || give.tags.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {give.category && (
              <span className="rounded-full bg-warning-bg px-3 py-1 text-xs font-semibold text-primary">
                {give.category}
              </span>
            )}
            {give.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-surface-3 px-3 py-1 text-xs text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-row items-center justify-between gap-4 sm:flex-col sm:items-end">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium",
            matched
              ? "bg-primary text-white"
              : "bg-surface-3 text-muted-foreground",
          ].join(" ")}
        >
          {matched && <Check size={14} />}
          {matched ? "Matched" : "No match yet"}
        </span>
        <span className="text-sm text-muted-foreground">
          {matchCount > 0
            ? `${matchCount} ${matchCount === 1 ? "match" : "matches"}`
            : `${frequency} ${frequency === 1 ? "submission" : "similar submissions"}`}
        </span>
      </div>
    </article>
  );
}

function EmptyGiveState(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border-strong bg-surface py-16 text-muted-foreground">
      <Heart size={30} className="opacity-35" />
      <p className="text-sm italic">No gives yet.</p>
      <p className="max-w-md text-center text-xs">
        Attendees will see their gives here once they complete onboarding.
      </p>
    </div>
  );
}
