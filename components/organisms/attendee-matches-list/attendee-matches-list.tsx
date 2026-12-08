"use client";

import {
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  Gift,
  Star,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AttendeeMatchCard } from "@/components/organisms/attendee-match-card/attendee-match-card";
import type { MatchStatus } from "@/types/entities";

export interface AttendeeMatchView {
  id: string;
  otherAttendeeId: string;
  role: "giver" | "receiver";
  status: MatchStatus;
  /** This viewer has accepted. */
  acceptedByMe?: boolean;
  /** The other person has accepted. */
  acceptedByThem?: boolean;
  createdAt: string;
  otherName: string;
  otherEmail: string;
  otherPhone: string | null;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  giveText: string | null;
  dreamText: string | null;
  whySentence?: string | null;
  /** The note both people read about this match, and what to talk about (FR-MAT-8). */
  explanation?: string | null;
  talkingPoint?: string | null;
  conversationId?: string | null;
  realtimeChannelKey?: string | null;
  latestMessageBody?: string | null;
  latestMessageAt?: string | null;
  latestMessageSenderId?: string | null;
  unreadCount?: number;
}

interface GroupedAttendeeMatchView {
  key: string;
  createdAt: string;
  otherName: string;
  otherEmail: string;
  otherPhone: string | null;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  items: AttendeeMatchView[];
}

interface AttendeeMatchesListProps {
  matches: AttendeeMatchView[];
  eventId: string;
  eventName: string | null;
  token: string;
  variant?: "default" | "clientGrid";
  currentName?: string;
}

type SortMode = "recent" | "oldest" | null;

interface FilterButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

function FilterButton({
  active,
  onClick,
  icon,
  label,
}: FilterButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground border-primary shadow-sm"
          : "bg-surface text-muted-foreground border-border hover:border-primary/40 hover:text-foreground",
      ].join(" ")}
    >
      {icon}
      {label}
    </button>
  );
}

export function AttendeeMatchesList({
  matches,
  eventId,
  eventName,
  token,
  variant = "default",
  currentName,
}: AttendeeMatchesListProps): React.ReactElement {
  const [showReceiving, setShowReceiving] = useState(false);
  const [showGiving, setShowGiving] = useState(false);
  const [sort, setSort] = useState<SortMode>(null);

  const groupedMatches = useMemo(
    () => groupMatchesByPerson(matches),
    [matches],
  );

  const visibleMatches = useMemo(() => {
    let result = groupedMatches;

    // Role filter, if either toggle is on, narrow to those roles. If both
    // off, show all (the user has no role preference applied).
    if (showReceiving || showGiving) {
      result = result.filter((group) => {
        if (showReceiving && group.items.some((m) => m.role === "receiver"))
          return true;
        if (showGiving && group.items.some((m) => m.role === "giver"))
          return true;
        return false;
      });
    }

    // Sort, only one sort can be active at a time. If neither is on, the
    // natural server order (most recent first) is preserved.
    if (sort === "recent" || sort === "oldest") {
      const dir = sort === "recent" ? -1 : 1;
      result = [...result].sort((a, b) => {
        const at = new Date(a.createdAt).getTime();
        const bt = new Date(b.createdAt).getTime();
        return at === bt ? 0 : at < bt ? -1 * dir : 1 * dir;
      });
    }

    return result;
  }, [groupedMatches, showReceiving, showGiving, sort]);

  function toggleSort(next: "recent" | "oldest") {
    setSort((prev) => (prev === next ? null : next));
  }

  if (variant === "clientGrid") {
    return (
      <div>
        {groupedMatches.length > 0 && (
          <div className="mx-auto mb-5 flex max-w-[860px] flex-wrap items-center gap-2">
            <FilterButton
              active={showReceiving}
              onClick={() => setShowReceiving((v) => !v)}
              icon={<Star size={12} />}
              label="Receiving"
            />
            <FilterButton
              active={showGiving}
              onClick={() => setShowGiving((v) => !v)}
              icon={<Gift size={12} />}
              label="Giving"
            />
            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
            <FilterButton
              active={sort === "recent"}
              onClick={() => toggleSort("recent")}
              icon={<ArrowDownNarrowWide size={12} />}
              label="Most recent"
            />
            <FilterButton
              active={sort === "oldest"}
              onClick={() => toggleSort("oldest")}
              icon={<ArrowUpNarrowWide size={12} />}
              label="Oldest"
            />
          </div>
        )}

        {groupedMatches.length === 0 ? (
          <div className="mx-auto max-w-[860px] rounded-lg border border-border/60 bg-surface py-16 text-center">
            <p className="text-sm text-muted-foreground">
              No matches yet. Check back soon, your organizer is working on it.
            </p>
          </div>
        ) : visibleMatches.length === 0 ? (
          <div className="mx-auto max-w-[860px] rounded-lg border border-border/60 bg-surface py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No matches match your filters.
            </p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-[860px] gap-4 lg:grid-cols-2">
            {visibleMatches.map((m) => (
              <AttendeeMatchCard
                key={m.key}
                eventId={eventId}
                token={token}
                currentName={currentName}
                otherName={m.otherName}
                otherEmail={m.otherEmail}
                otherPhone={m.otherPhone}
                otherPhotoUrl={m.otherPhotoUrl}
                otherOccupation={m.otherOccupation}
                matches={m.items}
                variant="clientCard"
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Section heading */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-sm font-bold text-foreground font-heading">
          Your Matches
        </span>
        {groupedMatches.length > 0 && (
          <span className="text-xs text-muted-foreground bg-surface-2 px-2 py-0.5 rounded-full">
            {groupedMatches.length}
          </span>
        )}
      </div>

      {/* Filter buttons */}
      {groupedMatches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <FilterButton
            active={showReceiving}
            onClick={() => setShowReceiving((v) => !v)}
            icon={<Star size={12} />}
            label="I am Receiving"
          />
          <FilterButton
            active={showGiving}
            onClick={() => setShowGiving((v) => !v)}
            icon={<Gift size={12} />}
            label="I am Giving"
          />
          <span className="w-px h-5 bg-border mx-1" aria-hidden="true" />
          <FilterButton
            active={sort === "recent"}
            onClick={() => toggleSort("recent")}
            icon={<ArrowDownNarrowWide size={12} />}
            label="Most Recent"
          />
          <FilterButton
            active={sort === "oldest"}
            onClick={() => toggleSort("oldest")}
            icon={<ArrowUpNarrowWide size={12} />}
            label="Oldest to Newest"
          />
        </div>
      )}

      {/* Event group label */}
      {eventName && groupedMatches.length > 0 && (
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-3">
          {eventName}
        </p>
      )}

      {groupedMatches.length === 0 ? (
        <div className="bg-surface border border-border/60 rounded-md py-14 text-center">
          <p className="text-sm text-muted-foreground">
            No matches yet. Check back soon, your organizer is working on it.
          </p>
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="bg-surface border border-border/60 rounded-md py-10 text-center">
          <p className="text-sm text-muted-foreground">
            No matches match your filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleMatches.map((m) => (
            <AttendeeMatchCard
              key={m.key}
              eventId={eventId}
              token={token}
              otherName={m.otherName}
              otherEmail={m.otherEmail}
              otherPhone={m.otherPhone}
              otherPhotoUrl={m.otherPhotoUrl}
              otherOccupation={m.otherOccupation}
              matches={m.items}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function groupMatchesByPerson(
  matches: AttendeeMatchView[],
): GroupedAttendeeMatchView[] {
  // Group by match.id (one card per match) rather than otherAttendeeId.
  // The same two attendees can have multiple matches with different roles
  // (e.g. Danish gives to Abdullah, and Abdullah gives to Danish). Grouping
  // by otherAttendeeId collapsed those into a single card with mixed
  // roles/statuses where the Accept button could appear on an already-
  // unlocked match, and the "Giving"/"Receiving" label became vague
  // ("You are matched"). Separate cards per match keep the role and status
  // clear for each pair.
  const groups = new Map<string, GroupedAttendeeMatchView>();

  for (const match of matches) {
    const existing = groups.get(match.id);
    if (existing) {
      existing.items.push(match);
      if (match.createdAt > existing.createdAt) {
        existing.createdAt = match.createdAt;
      }
      continue;
    }

    groups.set(match.id, {
      key: match.id,
      createdAt: match.createdAt,
      otherName: match.otherName,
      otherEmail: match.otherEmail,
      otherPhone: match.otherPhone,
      otherPhotoUrl: match.otherPhotoUrl,
      otherOccupation: match.otherOccupation,
      items: [match],
    });
  }

  return Array.from(groups.values()).map((group) => ({
    ...group,
    items: [...group.items].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
  }));
}
