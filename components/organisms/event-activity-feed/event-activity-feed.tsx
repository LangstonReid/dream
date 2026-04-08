"use client";

import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Activity, AlertCircle } from "lucide-react";

import { useEventActivity } from "@/lib/hooks/use-events";

interface EventActivityFeedProps {
  eventId: string;
}

const FILTER_OPTIONS = [
  { value: "all", label: "All Activity" },
  { value: "attendee.onboarding_completed", label: "New Signups" },
  { value: "match.created", label: "Match Created" },
  { value: "match.accepted", label: "Match Accepted" },
  { value: "contact.revealed", label: "Contact Revealed" },
] as const;

const ACTION_LABELS: Record<string, string> = {
  "attendee.onboarding_completed": "New signup",
  "attendee.invited": "Attendee invited",
  "attendees.bulk_invited": "Attendees bulk invited",
  "attendee.invite_resent": "Invite resent",
  "attendee.deleted": "Attendee removed",
  "attendee.profile_updated": "Profile updated",
  "match.created": "Match created",
  "match.ai_accepted": "AI suggestion accepted",
  "match.notified": "Match notification sent",
  "match.accepted": "Match accepted",
  "match.declined": "Match declined",
  "match.deleted": "Match removed",
  "contact.revealed": "Contact revealed",
  "suggestion.rejected": "AI suggestion rejected",
  "event.created": "Event created",
  "event.updated": "Event updated",
  "event.activated": "Event activated",
  "event.archived": "Event archived",
  "event.deleted": "Event deleted",
};

function humanizeAction(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

export function EventActivityFeed({
  eventId,
}: EventActivityFeedProps): React.ReactElement {
  const [filter, setFilter] = useState<string>("all");
  const { data: items = [], isLoading, isError } = useEventActivity(
    eventId,
    filter,
  );

  const isFilterActive = filter !== "all";

  return (
    <section className='bg-white border border-border rounded-xl p-6'>
      <div className='flex items-center justify-between gap-3 mb-4'>
        <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground'>
          Activity Feed
        </h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className='text-xs px-2.5 py-1.5 rounded-lg border border-border bg-white text-foreground cursor-pointer focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20'
        >
          {FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {isError ? (
        <div className='flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm'>
          <AlertCircle size={15} className='shrink-0' />
          Activity feed could not be loaded. Please refresh the page.
        </div>
      ) : isLoading ? (
        <div className='space-y-3'>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className='flex items-center gap-3 py-2 animate-pulse'
            >
              <div className='w-7 h-7 rounded-full bg-black/5 shrink-0' />
              <div className='flex-1 space-y-1.5'>
                <div className='h-3 w-2/3 bg-black/5 rounded' />
                <div className='h-2.5 w-1/3 bg-black/5 rounded' />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className='text-center py-10 text-muted-foreground'>
          <p className='text-sm italic'>
            {isFilterActive
              ? "No activity matches this filter."
              : "No activity yet. Activity will appear here as attendees join and matches are created."}
          </p>
        </div>
      ) : (
        <div className='space-y-1 max-h-[36rem] overflow-y-auto pr-1'>
          {items.map((item) => (
            <div
              key={item.id}
              className='flex items-start gap-3 py-2.5 border-b border-border/40 last:border-0'
            >
              <div className='w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5'>
                <Activity size={13} className='text-primary' />
              </div>
              <div className='flex-1 min-w-0'>
                <p className='text-sm text-foreground leading-snug'>
                  <span className='font-medium'>{humanizeAction(item.action)}</span>
                  {item.actorName && (
                    <>
                      <span className='text-muted-foreground'> by </span>
                      <span className='font-medium text-foreground'>
                        {item.actorName}
                      </span>
                    </>
                  )}
                </p>
                <p className='text-[11px] text-muted-foreground/70 mt-0.5'>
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
