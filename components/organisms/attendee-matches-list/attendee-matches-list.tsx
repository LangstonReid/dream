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
  role: "giver" | "receiver";
  status: MatchStatus;
  createdAt: string;
  otherName: string;
  otherEmail: string;
  otherPhone: string | null;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  giveText: string | null;
  dreamText: string | null;
}

interface AttendeeMatchesListProps {
  matches: AttendeeMatchView[];
  eventId: string;
  eventName: string | null;
  token: string;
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
          ? "bg-primary text-white border-primary shadow-sm"
          : "bg-white text-muted-foreground border-border hover:border-primary/40 hover:text-foreground",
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
}: AttendeeMatchesListProps): React.ReactElement {
  const [showReceiving, setShowReceiving] = useState(false);
  const [showGiving, setShowGiving] = useState(false);
  const [sort, setSort] = useState<SortMode>(null);

  const visibleMatches = useMemo(() => {
    let result = matches;

    // Role filter — if either toggle is on, narrow to those roles. If both
    // off, show all (the user has no role preference applied).
    if (showReceiving || showGiving) {
      result = result.filter((m) => {
        if (showReceiving && m.role === "receiver") return true;
        if (showGiving && m.role === "giver") return true;
        return false;
      });
    }

    // Sort — only one sort can be active at a time. If neither is on, the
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
  }, [matches, showReceiving, showGiving, sort]);

  function toggleSort(next: "recent" | "oldest") {
    setSort((prev) => (prev === next ? null : next));
  }

  return (
    <div>
      {/* Section heading */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-sm font-bold text-foreground">Your Matches</span>
        {matches.length > 0 && (
          <span className="text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full">
            {matches.length}
          </span>
        )}
      </div>

      {/* Filter buttons */}
      {matches.length > 0 && (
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
      {eventName && matches.length > 0 && (
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-3">
          {eventName}
        </p>
      )}

      {matches.length === 0 ? (
        <div className="bg-white border border-border/60 rounded-2xl py-14 text-center">
          <p className="text-sm text-muted-foreground">
            No matches yet. Check back soon — your organizer is working on it.
          </p>
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="bg-white border border-border/60 rounded-2xl py-10 text-center">
          <p className="text-sm text-muted-foreground">
            No matches match your filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleMatches.map((m) => (
            <AttendeeMatchCard
              key={m.id}
              matchId={m.id}
              eventId={eventId}
              token={token}
              role={m.role}
              status={m.status}
              otherName={m.otherName}
              otherEmail={m.otherEmail}
              otherPhone={m.otherPhone}
              otherPhotoUrl={m.otherPhotoUrl}
              otherOccupation={m.otherOccupation}
              giveText={m.giveText}
              dreamText={m.dreamText}
            />
          ))}
        </div>
      )}
    </div>
  );
}
