"use client";

import { format, parseISO } from "date-fns";
import {
  Calendar,
  Check,
  ImageIcon,
  MapPin,
  Plus,
  Search,
  Share2,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { EventCategoryBadge } from "@/components/atoms/event-category-badge/event-category-badge";
import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { OrganizerActivityWidget } from "@/components/organisms/organizer-activity-widget/organizer-activity-widget";
import { useAuth } from "@/lib/hooks/use-auth";
import {
  useDeleteEvent,
  useEventsByOrganizer,
  useOrganizerEventStats,
} from "@/lib/hooks/use-events";
import type { Event, EventStatus } from "@/types/entities";

async function copyShareLink(eventId: string): Promise<void> {
  const url = `${window.location.origin}/event/${eventId}/join`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Invite link copied to clipboard.");
  } catch {
    toast.error("Could not copy link. Please try again.");
  }
}

const STATUS_TONE: Record<EventStatus, string> = {
  draft: "border-border-strong bg-surface-3 text-text-dim",
  active: "border-success-bd bg-success-bg text-success-fg",
  archived: "border-danger-bd bg-danger-bg text-danger-fg",
};

interface EventCardProps {
  event: Event;
  connectionsMade: number | undefined;
  suggestionsWaiting: number | undefined;
}

function EventCard({
  event,
  connectionsMade,
  suggestionsWaiting,
}: EventCardProps): React.ReactElement {
  const router = useRouter();
  const { mutate: deleteEvent, isPending: isDeleting } = useDeleteEvent();
  const [confirming, setConfirming] = useState(false);
  const hasSuggestions =
    suggestionsWaiting !== undefined && suggestionsWaiting > 0;
  const statusLabel =
    event.status.charAt(0).toUpperCase() + event.status.slice(1);

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    deleteEvent(event.id, { onSuccess: () => setConfirming(false) });
  }

  return (
    <article className="group flex min-h-[460px] flex-col overflow-hidden rounded-lg border border-border-strong bg-surface shadow-[var(--card-shadow)] transition-all hover:border-primary/50 hover:shadow-[var(--card-shadow)]">
      <button
        type="button"
        onClick={() => router.push(`/dashboard/events/${event.id}`)}
        className="flex flex-1 flex-col text-left"
      >
        {event.coverImageUrl ? (
          // biome-ignore lint/performance/noImgElement: event cover URLs are user-uploaded and already rendered with img in organizer event surfaces.
          <img
            src={event.coverImageUrl}
            alt={event.name}
            className="h-[190px] w-full object-cover sm:h-[198px]"
          />
        ) : (
          <div
            className="flex h-[190px] w-full items-center justify-center sm:h-[198px]"
            style={{
              background: event.accentColor
                ? `linear-gradient(135deg, ${event.accentColor}22 0%, ${event.accentColor}44 100%)`
                : "linear-gradient(135deg, var(--primary-tint) 0%, var(--surface-3) 100%)",
            }}
          >
            <ImageIcon size={30} className="text-text-faint/35" />
          </div>
        )}

        <div className="flex flex-1 flex-col px-5 py-5 sm:px-6">
          <div>
            <h2 className="line-clamp-2 text-[21px] font-bold leading-tight tracking-[-0.02em] text-heading">
              {event.name}
            </h2>
            {event.hostName && (
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-text-dim">
                <User size={13} className="shrink-0" />
                <span className="truncate">{event.hostName}</span>
              </p>
            )}
          </div>

          {event.description && (
            <p className="mt-4 line-clamp-2 min-h-[42px] text-sm leading-6 text-text-dim">
              {event.description}
            </p>
          )}
          {!event.description && <div className="mt-4 min-h-[42px]" />}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span
              className={[
                "inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold",
                STATUS_TONE[event.status],
              ].join(" ")}
            >
              {statusLabel}
            </span>
            {event.category && (
              <EventCategoryBadge
                category={event.category}
                className="px-3 py-1 text-sm font-bold"
                withIcon
              />
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-sm font-medium text-text-dim min-[420px]:grid-cols-2">
            <span className="flex min-w-0 items-center gap-2">
              <Users size={15} className="shrink-0" />
              {event.attendeeCount}{" "}
              {event.attendeeCount === 1 ? "Attendee" : "Attendees"}
            </span>
            {event.attendeeCap && (
              <span className="flex min-w-0 items-center gap-2">
                <Users size={15} className="shrink-0 opacity-40" />
                Cap: {event.attendeeCap.toLocaleString()}
              </span>
            )}
            {event.eventDate && (
              <span className="flex min-w-0 items-center gap-2">
                <Calendar size={15} className="shrink-0" />
                {format(parseISO(event.eventDate), "MMM d, yyyy")}
              </span>
            )}
            {event.location && (
              <span className="flex min-w-0 items-center gap-2">
                <MapPin size={15} className="shrink-0" />
                <span className="truncate">{event.location}</span>
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <EventStatPill
              label={
                connectionsMade === 1 ? "connection made" : "connections made"
              }
              value={connectionsMade}
            />
            <EventStatPill
              label="suggestions waiting"
              value={suggestionsWaiting}
              tone={hasSuggestions ? "accent" : "neutral"}
              pulse={hasSuggestions}
            />
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between border-t border-border bg-surface-2 px-5 py-4 sm:px-6">
        <Link
          href={`/dashboard/events/${event.id}`}
          className="inline-flex items-center gap-1 rounded-sm bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-[0_6px_14px_var(--primary-tint-bd)] transition hover:opacity-90"
        >
          Manage →
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              void copyShareLink(event.id);
            }}
            className="inline-flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm font-semibold text-text-dim transition hover:bg-primary/10 hover:text-primary"
            title="Copy invite link"
          >
            <Share2 size={16} />
            Share
          </button>

          {confirming ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-text-dim">Delete?</span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setConfirming(false);
                }}
                disabled={isDeleting}
                className="rounded-sm p-1.5 text-text-dim transition hover:bg-hover hover:text-heading disabled:opacity-40"
                title="Cancel"
              >
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="rounded-sm p-1.5 text-danger-fg transition hover:bg-danger-bg hover:text-danger-fg/80 disabled:opacity-40"
                title="Confirm delete"
              >
                {isDeleting ? (
                  <span className="text-xs">…</span>
                ) : (
                  <Check size={14} />
                )}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setConfirming(true);
              }}
              className="rounded-sm p-2 text-text-dim transition hover:bg-danger-bg hover:text-danger-fg"
              title="Delete event"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function EventStatPill({
  label,
  value,
  tone = "neutral",
  pulse = false,
}: {
  label: string;
  value: number | undefined;
  tone?: "neutral" | "accent";
  pulse?: boolean;
}): React.ReactElement {
  const display = value === undefined ? ", " : value.toLocaleString();
  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
        tone === "accent"
          ? "border-primary-tint-bd bg-primary-tint text-primary"
          : "border-border-strong bg-surface-3 text-text-dim",
      ].join(" ")}
    >
      {pulse && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
      <span className="font-bold text-heading">{display}</span>
      <span>{label}</span>
    </span>
  );
}

export default function DashboardPage(): React.ReactElement {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuth();
  const {
    data: events = [],
    isLoading,
    isError,
  } = useEventsByOrganizer(user?.id);
  const { data: organizerStats } = useOrganizerEventStats(user?.id);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.location?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q) ||
        e.hostName?.toLowerCase().includes(q),
    );
  }, [events, search]);

  return (
    <div className="mx-auto max-w-[1620px]">
      <UrlGatedCelebration
        param="welcome"
        title="Welcome to Dream"
        subtitle="Your account is live. Create your first community and let the matching engine do the rest."
      />
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="mb-2 text-[34px] font-extrabold leading-tight tracking-[-0.035em] text-primary sm:text-[40px]">
            Events
          </h1>
          <p className="text-lg text-text-dim sm:text-xl">
            Your events at a glance.
          </p>
        </div>
        <Button
          className="h-14 rounded-sm px-7 text-base font-bold shadow-[0_8px_22px_var(--primary-tint-bd)]"
          variant="primary"
          onClick={() => setIsModalOpen(true)}
        >
          <Plus size={18} className="mr-2" />
          Create Event
        </Button>
      </div>

      {!isLoading && !isError && events.length > 0 && (
        <div className="relative mb-8 w-full sm:max-w-[540px]">
          <Search
            size={20}
            className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-text-faint"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, location, category…"
            className="h-14 w-full rounded-sm border border-border-strong bg-surface pl-14 pr-4 text-base text-foreground shadow-sm outline-none transition placeholder:text-text-faint focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
          />
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="min-h-[460px] overflow-hidden rounded-lg border border-border-strong bg-surface animate-pulse"
            >
              <div className="h-[198px] bg-hover" />
              <div className="space-y-4 p-6">
                <div className="h-5 w-3/4 rounded bg-hover" />
                <div className="h-4 w-1/2 rounded bg-hover" />
                <div className="h-12 w-full rounded bg-hover" />
              </div>
            </div>
          ))}
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-center py-16 text-center">
          <p className="text-sm text-danger-fg">
            Your events could not be loaded. Please refresh the page or try
            again later.
          </p>
        </div>
      )}

      {!isLoading && !isError && events.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface px-6 py-16 text-center">
          <p className="mb-1 text-sm font-semibold text-text-dim">
            You have not created any events yet.
          </p>
          <p className="mb-6 text-xs text-text-faint">
            Create your first event to get started.
          </p>
          <Button
            className="rounded-sm"
            variant="primary"
            onClick={() => setIsModalOpen(true)}
          >
            Create your first event
          </Button>
        </div>
      )}

      {!isLoading && !isError && events.length > 0 && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No events match &ldquo;{search}&rdquo;.
          </p>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((event) => {
            const stat = organizerStats?.[event.id];
            return (
              <EventCard
                key={event.id}
                event={event}
                connectionsMade={stat?.connectionsMade}
                suggestionsWaiting={stat?.suggestionsWaiting}
              />
            );
          })}
        </div>
      )}

      {!isLoading && !isError && events.length > 0 && (
        <div className="mt-10">
          <OrganizerActivityWidget />
        </div>
      )}

      <CreateEventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => setIsModalOpen(false)}
      />
    </div>
  );
}
