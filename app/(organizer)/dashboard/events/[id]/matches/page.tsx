"use client";

import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { notFound, useParams } from "next/navigation";
import { toast } from "sonner";
import { EventQuickStats } from "@/components/molecules/event-quick-stats/event-quick-stats";
import { MatchPanelView } from "@/components/organisms/match-panel-view/match-panel-view";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useEvent, useEventStats } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { queryKeys } from "@/lib/query-keys";

function statValue(value: number | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "--";
}

export default function MatchPanelPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: stats, isLoading: statsLoading } = useEventStats(id);
  const { data: dreams = [] } = useDreamsByEvent(id);
  const { data: gives = [] } = useGivesByEvent(id);

  function handleRefresh() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.events.stats(id) });
    queryClient.invalidateQueries({
      queryKey: queryKeys.attendees.byEvent(id),
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.admin.matches(id),
    });
    toast.success("Matches refreshed.");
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

          <EventQuickStats
            className="xl:sticky xl:top-[120px]"
            onRefresh={handleRefresh}
            items={[
              { label: "Attendees", value: attendees.length.toLocaleString() },
              {
                label: "Matches",
                value: statsLoading ? "--" : statValue(stats?.matchesCreated),
              },
              { label: "Dreams", value: dreams.length.toLocaleString() },
              { label: "Gives", value: gives.length.toLocaleString() },
            ]}
          />
        </section>
      </main>
    </div>
  );
}
