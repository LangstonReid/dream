"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";

import { useAuth } from "@/lib/hooks/use-auth";
import { Button } from "@/components/atoms/button/button";
import { AdminCreateMatchModal } from "@/components/organisms/admin-create-match-modal/admin-create-match-modal";
import type { AdminEvent } from "@/app/api/admin/events/route";
import type { AdminEventAttendee } from "@/app/api/admin/events/[id]/attendees/route";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string): string {
  if (status === "active")
    return "text-green-600 bg-green-500/10 border-green-500/20";
  if (status === "draft")
    return "text-yellow-600 bg-yellow-500/10 border-yellow-500/20";
  return "text-zinc-500 bg-zinc-500/10 border-zinc-500/20";
}

function statusDot(status: string): string {
  if (status === "active") return "bg-green-500";
  if (status === "draft") return "bg-yellow-500";
  return "bg-zinc-400";
}

function RowSkeleton(): React.ReactElement {
  return (
    <tr className="animate-pulse">
      {[1, 2].map((i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-3 bg-black/[0.06] rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminEventDetailPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const eventId = params.id;

  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [attendees, setAttendees] = useState<AdminEventAttendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchModalOpen, setMatchModalOpen] = useState(false);

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    if (!profile || profile.userRole !== "super_admin" || !eventId) return;
    setLoading(true);

    Promise.all([
      fetch("/api/admin/events").then((r) => r.json()),
      fetch(`/api/admin/events/${eventId}/attendees`).then((r) => r.json()),
    ])
      .then(([eventsJson, attendeesJson]) => {
        if (eventsJson.success) {
          const found = (eventsJson.data as AdminEvent[]).find(
            (e) => e.id === eventId,
          );
          setEvent(found ?? null);
        }
        if (attendeesJson.success) setAttendees(attendeesJson.data ?? []);
        if (!eventsJson.success || !attendeesJson.success)
          setError("Could not load event data.");
      })
      .catch(() => setError("Could not load event data."))
      .finally(() => setLoading(false));
  }, [profile, eventId]);

  function refreshAttendees() {
    if (!eventId) return;
    fetch(`/api/admin/events/${eventId}/attendees`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAttendees(json.data ?? []);
      })
      .catch(() => {});
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/admin/events"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft size={15} />
        All Events
      </Link>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Event header */}
      {event && (
        <div className="bg-white border border-border rounded-xl px-6 py-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {event.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Organizer:{" "}
              <span className="text-foreground font-medium">
                {event.organizerName ?? "—"}
              </span>{" "}
              &middot; {event.organizerEmail}
            </p>
            {event.tenantId && (
              <p className="text-xs text-muted-foreground font-mono">
                Tenant: {event.tenantId}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span
              className={[
                "inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize",
                statusBadge(event.status),
              ].join(" ")}
            >
              <span
                className={[
                  "w-1.5 h-1.5 rounded-full",
                  statusDot(event.status),
                ].join(" ")}
              />
              {event.status}
            </span>
            <Button
              size="sm"
              onClick={() => setMatchModalOpen(true)}
              className="flex items-center gap-1.5"
            >
              <Plus size={14} />
              Create Match
            </Button>
          </div>
        </div>
      )}

      {/* Attendees table */}
      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Attendees</h2>
          <span className="text-xs text-muted-foreground">
            {attendees.length} total
          </span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-black/[0.02]">
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Email
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              [0, 1, 2, 3].map((i) => <RowSkeleton key={i} />)
            ) : attendees.length === 0 ? (
              <tr>
                <td
                  colSpan={2}
                  className="px-6 py-12 text-center text-sm text-muted-foreground"
                >
                  No attendees registered for this event.
                </td>
              </tr>
            ) : (
              attendees.map((a) => (
                <tr
                  key={a.id}
                  className="hover:bg-black/[0.01] transition-colors"
                >
                  <td className="px-6 py-4 font-medium text-foreground">
                    {a.name}
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">{a.email}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Match Modal */}
      <AdminCreateMatchModal
        open={matchModalOpen}
        onClose={() => setMatchModalOpen(false)}
        onSuccess={refreshAttendees}
        preselectedEventId={eventId}
      />
    </div>
  );
}
