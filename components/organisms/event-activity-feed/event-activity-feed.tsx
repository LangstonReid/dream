"use client";

import { formatDistanceToNow } from "date-fns";
import { Activity, AlertCircle } from "lucide-react";

import { useEventActivity } from "@/lib/hooks/use-events";

interface EventActivityFeedProps {
  eventId: string;
}

// Attendee-initiated actions surfaced in the User Activity Feed. Everything
// else (organizer match creation, admin notifications, event lifecycle edits)
// is intentionally excluded — this page is a read-only window into what
// *attendees* are doing inside the event.
const ATTENDEE_ACTIONS = new Set<string>([
  "attendee.invite_clicked",
  "attendee.onboarding_completed",
  "attendee.profile_updated",
  "attendee.match_opened",
  "attendee.contact_copied",
  "attendee.connected",
  "attendee.dream_deleted",
  "attendee.give_deleted",
  "match.accepted",
  "match.declined",
]);

function phraseFor(action: string, actorName: string | null): string {
  const name = actorName ?? "An attendee";
  switch (action) {
    case "attendee.invite_clicked":
      return `${name} clicked their invite link`;
    case "attendee.onboarding_completed":
      return `${name} completed onboarding`;
    case "attendee.profile_updated":
      return `${name} updated their profile`;
    case "attendee.match_opened":
      return `${name} opened a match`;
    case "attendee.contact_copied":
      return `${name} copied a match's contact email`;
    case "attendee.connected":
      return `${name} connected with their match`;
    case "attendee.dream_deleted":
      return `${name} removed one of their Dreams`;
    case "attendee.give_deleted":
      return `${name} removed one of their Gives`;
    case "match.accepted":
      return `${name} accepted a match`;
    case "match.declined":
      return `${name} declined a match`;
    default:
      return `${name} took an action`;
  }
}

export function EventActivityFeed({
  eventId,
}: EventActivityFeedProps): React.ReactElement {
  const { data: items = [], isLoading, isError } = useEventActivity(eventId);

  const attendeeItems = items.filter(
    (item) =>
      item.actorKind === "attendee" && ATTENDEE_ACTIONS.has(item.action),
  );

  return (
    <section className="rounded-xl border border-border-strong bg-surface-2 p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          User Activity Feed
        </h2>
      </div>

      {isError ? (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-warning-bg border border-warning-bd text-warning-fg text-sm">
          <AlertCircle size={15} className="shrink-0" />
          Activity feed could not be loaded. Please refresh the page.
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 py-2 animate-pulse">
              <div className="w-7 h-7 rounded-full bg-surface-2 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-2/3 bg-surface-2 rounded" />
                <div className="h-2.5 w-1/3 bg-surface-2 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : attendeeItems.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">
          <p className="text-sm italic">
            No attendee activity yet. Actions will appear here as attendees
            click their invite links, complete onboarding, and interact with
            their matches.
          </p>
        </div>
      ) : (
        <div className="space-y-1 max-h-[36rem] overflow-y-auto pr-1">
          {attendeeItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 py-2.5 border-b border-border/40 last:border-0"
            >
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Activity size={13} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground leading-snug">
                  {phraseFor(item.action, item.actorName)}
                </p>
                <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                  {formatDistanceToNow(new Date(item.createdAt), {
                    addSuffix: true,
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
