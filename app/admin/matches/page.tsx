"use client";

import { ArrowLeftRight, Calendar, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminEvent } from "@/app/api/admin/events/route";
import { Modal } from "@/components/atoms/modal";
import { MatchPanelView } from "@/components/organisms/match-panel-view/match-panel-view";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function CardSkeleton(): React.ReactElement {
  return (
    <div className="bg-white border border-border rounded-xl p-5 animate-pulse space-y-3">
      <div className="h-4 w-2/3 bg-black/5 rounded" />
      <div className="h-3 w-1/2 bg-black/5 rounded" />
      <div className="h-3 w-3/4 bg-black/5 rounded mt-3" />
      <div className="h-3 w-3/4 bg-black/5 rounded" />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminMatchesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeEvent, setActiveEvent] = useState<AdminEvent | null>(null);

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    if (!profile || profile.userRole !== "super_admin") return;
    setLoading(true);
    fetch("/api/admin/events")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setEvents(json.data ?? []);
        else setError("Could not load events.");
      })
      .catch(() => setError("Could not load events."))
      .finally(() => setLoading(false));
  }, [profile]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.organizerName?.toLowerCase().includes(q) ?? false) ||
        e.organizerEmail.toLowerCase().includes(q),
    );
  }, [events, search]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header — no CTA button per spec C4 */}
      <div className="flex items-center gap-3">
        <ArrowLeftRight size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Matches
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Tap an event to manage its match panel.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by event name, organizer name, or email…"
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
        />
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Cards grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm text-muted-foreground italic">
            {events.length === 0
              ? "No events found."
              : "No events match your search."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((event) => (
            <button
              key={event.id}
              type="button"
              onClick={() => setActiveEvent(event)}
              className="text-left bg-white border border-border rounded-xl p-5 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-foreground line-clamp-2">
                  {event.name}
                </p>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                  <Users size={12} />
                  {event.attendeeCount}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {event.organizerName ?? event.organizerEmail}
              </p>

              <div className="mt-4 pt-3 border-t border-border/60 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                    Date Created
                  </p>
                  <p className="text-xs text-foreground mt-0.5 inline-flex items-center gap-1">
                    <Calendar size={11} className="text-muted-foreground/70" />
                    {formatDate(event.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                    Last Activity
                  </p>
                  <p className="text-xs text-foreground mt-0.5">
                    {formatDate(event.lastActivity)}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Event match panel overlay */}
      <Modal
        isOpen={activeEvent !== null}
        onClose={() => setActiveEvent(null)}
        title={activeEvent?.name ?? ""}
        maxWidth="max-w-5xl"
      >
        {activeEvent && (
          <MatchPanelView
            eventId={activeEvent.id}
            headerSlot={
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Match Panel
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Organizer:{" "}
                  {activeEvent.organizerName ?? activeEvent.organizerEmail}
                </p>
              </div>
            }
          />
        )}
      </Modal>
    </div>
  );
}
