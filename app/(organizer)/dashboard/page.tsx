"use client";

import { format } from "date-fns";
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

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { EventCategoryBadge } from "@/components/atoms/event-category-badge/event-category-badge";
import { StatBadge } from "@/components/atoms/stat-badge/stat-badge";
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

const STATUS_VARIANT: Record<EventStatus, "default" | "success" | "danger"> = {
  draft: "default",
  active: "success",
  archived: "danger",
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

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    deleteEvent(event.id, { onSuccess: () => setConfirming(false) });
  }

  return (
    <div className="group flex flex-col rounded-2xl border-2 border-border bg-white overflow-hidden hover:border-primary/30 hover:shadow-md transition-all">
      {/* Clickable top section */}
      <button
        type="button"
        onClick={() => router.push(`/dashboard/events/${event.id}`)}
        className="flex flex-col flex-1 text-left"
      >
        {/* Cover image / accent band */}
        {event.coverImageUrl ? (
          <img
            src={event.coverImageUrl}
            alt={event.name}
            className="h-36 w-full object-cover"
          />
        ) : (
          <div
            className="h-36 w-full flex items-center justify-center"
            style={{
              background: event.accentColor
                ? `linear-gradient(135deg, ${event.accentColor}22 0%, ${event.accentColor}44 100%)`
                : "linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%)",
            }}
          >
            <ImageIcon size={28} className="text-muted-foreground/30" />
          </div>
        )}

        {/* Card body */}
        <div className="flex flex-col flex-1 p-5 gap-3">
          {/* Name + host */}
          <div>
            <p className="font-bold text-foreground text-base leading-snug line-clamp-2">
              {event.name}
            </p>
            {event.hostName && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                <User size={11} className="shrink-0" />
                {event.hostName}
              </p>
            )}
          </div>

          {/* Description */}
          {event.description && (
            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
              {event.description}
            </p>
          )}

          {/* Status + attendee count + capacity */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={STATUS_VARIANT[event.status]}>
              {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
            </Badge>
            {event.category && (
              <EventCategoryBadge category={event.category} withIcon />
            )}
          </div>

          {/* Meta grid */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-auto">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users size={11} className="shrink-0" />
              {event.attendeeCount}{" "}
              {event.attendeeCount === 1 ? "Attendee" : "Attendees"}
            </span>
            {event.attendeeCap && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users size={11} className="shrink-0 opacity-40" />
                Cap: {event.attendeeCap.toLocaleString()}
              </span>
            )}
            {event.eventDate && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar size={11} className="shrink-0" />
                {format(new Date(event.eventDate), "MMM d, yyyy")}
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                <MapPin size={11} className="shrink-0" />
                <span className="truncate">{event.location}</span>
              </span>
            )}
          </div>

          {/* Outcome stats */}
          <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-border/50">
            <StatBadge
              label={
                connectionsMade === 1 ? "connection made" : "connections made"
              }
              value={connectionsMade}
            />
            <StatBadge
              label="suggestions waiting"
              value={suggestionsWaiting}
              tone={
                suggestionsWaiting !== undefined && suggestionsWaiting > 0
                  ? "accent"
                  : "neutral"
              }
              pulse={suggestionsWaiting !== undefined && suggestionsWaiting > 0}
            />
          </div>
        </div>
      </button>

      {/* Action bar */}
      <div className="flex items-center justify-between px-5 py-3 border-t border-border/60 bg-black/[0.01]">
        <Link
          href={`/dashboard/events/${event.id}`}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors shadow-sm"
        >
          Manage →
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              void copyShareLink(event.id);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/5 text-xs font-medium transition-colors"
            title="Copy invite link"
          >
            <Share2 size={13} />
            Share
          </button>

          {confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Delete?</span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setConfirming(false);
                }}
                disabled={isDeleting}
                className="p-1 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                title="Cancel"
              >
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="p-1 text-red-500 hover:text-red-600 transition-colors disabled:opacity-40"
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
              className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete event"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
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
    <div className="max-w-6xl mx-auto">
      <UrlGatedCelebration
        param="welcome"
        title="Welcome to Dream"
        subtitle="Your account is live. Create your first community and let the matching engine do the rest."
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-1">
            Events
          </h1>
          <p className="text-muted-foreground">Your events at a glance.</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={15} className="mr-1.5" />
          Create Event
        </Button>
      </div>

      {/* Search */}
      {!isLoading && !isError && events.length > 0 && (
        <div className="relative mb-6">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, location, category…"
            className="w-full sm:max-w-sm pl-9 pr-4 py-2 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl border-2 border-border bg-white overflow-hidden animate-pulse"
            >
              <div className="h-36 bg-black/5" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-black/5 rounded w-3/4" />
                <div className="h-3 bg-black/5 rounded w-1/2" />
                <div className="h-3 bg-black/5 rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="flex items-center justify-center py-16 text-center">
          <p className="text-sm text-red-500">
            Your events could not be loaded. Please refresh the page or try
            again later.
          </p>
        </div>
      )}

      {/* Empty state — no events at all */}
      {!isLoading && !isError && events.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed border-border rounded-2xl bg-white text-center px-6">
          <p className="text-muted-foreground text-sm mb-1 font-medium">
            You have not created any events yet.
          </p>
          <p className="text-muted-foreground/60 text-xs mb-6">
            Create your first event to get started.
          </p>
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            Create your first event
          </Button>
        </div>
      )}

      {/* Empty search result */}
      {!isLoading && !isError && events.length > 0 && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No events match &ldquo;{search}&rdquo;.
          </p>
        </div>
      )}

      {/* Card grid */}
      {!isLoading && !isError && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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

      {/* Recent activity across all of the organizer's events */}
      {!isLoading && !isError && events.length > 0 && (
        <OrganizerActivityWidget />
      )}

      <CreateEventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => setIsModalOpen(false)}
      />
    </div>
  );
}
