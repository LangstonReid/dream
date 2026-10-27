"use client";

import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { RefreshCw } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { MatchPanelView } from "@/components/organisms/match-panel-view/match-panel-view";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { matchSnapshot as copy } from "@/lib/copy/matches";
import { useEvent } from "@/lib/hooks/use-events";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import { scoreTier } from "@/lib/organizer/vocabulary";
import { queryKeys } from "@/lib/query-keys";

export default function MatchPanelPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: matches = [] } = useMatchesByEvent(id);
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);

  const loadSuggestions = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${id}/admin/ai-suggestions`);
      const json = (await res.json()) as {
        success: boolean;
        data?: AISuggestion[];
      };
      setSuggestions(json.data ?? []);
    } catch {
      setSuggestions([]);
    }
  }, [id]);

  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  // Numbers that belong to matching and appear nowhere else.
  const snapshot = useMemo(() => {
    const active = matches.filter((m) =>
      ["notified", "pending"].includes(m.status),
    ).length;
    const completed = matches.filter((m) =>
      ["accepted", "unlocked"].includes(m.status),
    ).length;
    const declined = matches.filter((m) => m.status === "declined").length;
    const responded = completed + declined;
    const scores = suggestions.map((s) => s.helpfulnessScore);
    return [
      { label: copy.active, value: String(active) },
      { label: copy.pending, value: String(suggestions.length) },
      { label: copy.completed, value: String(completed) },
      { label: copy.archived, value: String(declined) },
      {
        label: copy.accept_rate,
        value:
          responded > 0
            ? `${Math.round((completed / responded) * 100)}%`
            : copy.no_replies,
      },
      {
        label: copy.average_score,
        value:
          scores.length > 0
            ? `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}%`
            : copy.no_suggestions,
      },
    ];
  }, [matches, suggestions]);

  const tierSpread = useMemo(() => {
    const scores = suggestions.map((s) => s.helpfulnessScore);
    return scores.reduce<Record<string, number>>((acc, score) => {
      const tier = scoreTier(score);
      acc[tier] = (acc[tier] ?? 0) + 1;
      return acc;
    }, {});
  }, [suggestions]);

  function handleRefresh() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.matches(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.matches.byEvent(id) });
    void loadSuggestions();
    toast.success(copy.refreshed);
  }

  if (eventLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-[1320px] animate-pulse space-y-5">
          <div className="h-24 rounded bg-surface-2" />
          <div className="h-36 rounded-lg bg-surface-2" />
          <div className="h-80 rounded-lg bg-surface-2" />
        </div>
      </div>
    );
  }

  if (isError || !event) notFound();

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
        activeTab="matches"
      />

      <main className="mx-auto w-full max-w-[1320px] px-5 py-6 sm:px-8">
        <section
          id="matches"
          className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
        >
          <div className="min-w-0">
            <MatchPanelView
              eventId={id}
              initialTab="past"
              manualMatchLabel="Manual match"
            />
          </div>

          <aside className="rounded-lg border border-border bg-surface xl:sticky xl:top-[120px] xl:self-start">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <h2 className="text-[13px] font-bold text-heading">
                {copy.title}
              </h2>
              <button
                type="button"
                onClick={handleRefresh}
                aria-label={copy.refresh}
                className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
              >
                <RefreshCw size={13} />
              </button>
            </div>
            <dl className="divide-y divide-border/60 px-4 py-1">
              {snapshot.map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline justify-between gap-3 py-1.5"
                >
                  <dt className="text-[13px] text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="text-[14px] font-bold tabular-nums text-foreground">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            {Object.keys(tierSpread).length > 0 && (
              <div className="border-t border-border px-4 py-2.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-text-faint">
                  {copy.pending_by_tier}
                </p>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  {Object.entries(tierSpread)
                    .map(([tier, count]) => `${count} ${tier}`)
                    .join(", ")}
                </p>
              </div>
            )}
          </aside>
        </section>
      </main>
    </div>
  );
}
