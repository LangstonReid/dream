"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";

import { MatchPanelView } from "@/components/organisms/match-panel-view/match-panel-view";
import { useEvent } from "@/lib/hooks/use-events";

export default function MatchPanelPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);

  if (eventLoading) {
    return (
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="h-8 w-32 bg-black/5 rounded mb-6" />
        <div className="h-12 w-2/3 bg-black/5 rounded mb-4" />
        <div className="h-64 bg-black/5 rounded-xl" />
      </div>
    );
  }

  if (isError || !event) notFound();

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <Link
          href={`/dashboard/events/${id}`}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          ← Back to Event
        </Link>
      </div>

      <MatchPanelView
        eventId={id}
        headerSlot={
          <div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
              Match Panel
            </h1>
            <p className="text-sm text-muted-foreground mt-1">{event.name}</p>
          </div>
        }
      />
    </div>
  );
}
