"use client";

import Link from "next/link";
import { useParams, notFound } from "next/navigation";

import { EventStatsGrid } from "@/components/organisms/event-stats-grid/event-stats-grid";
import { EventActivityFeed } from "@/components/organisms/event-activity-feed/event-activity-feed";
import { useEvent } from "@/lib/hooks/use-events";

export default function EventActivityPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading, isError } = useEvent(id);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="h-8 w-32 bg-surface-2 rounded mb-6" />
        <div className="h-12 w-2/3 bg-surface-2 rounded mb-4" />
        <div className="h-24 bg-surface-2 rounded mb-6" />
        <div className="h-64 bg-surface-2 rounded" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Back */}
      <div className="mb-6">
        <Link
          href={`/dashboard/events/${id}`}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          ← Back to Event
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-accent to-heading bg-clip-text text-transparent">
            Activity
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{event.name}</p>
        </div>
      </div>

      {/* Engagement stats */}
      <div className="mb-8">
        <EventStatsGrid eventId={id} />
      </div>

      {/* Activity feed (filterable, polled, persisted) */}
      <EventActivityFeed eventId={id} />
    </div>
  );
}
