"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calendar } from "lucide-react";

import { useAuth } from "@/lib/hooks/use-auth";
import type { AdminEvent } from "@/app/api/admin/events/route";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string): string {
  if (status === "active") return "text-green-600 bg-green-500/10 border-green-500/20";
  if (status === "draft") return "text-yellow-600 bg-yellow-500/10 border-yellow-500/20";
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
      {[1, 2, 3, 4, 5].map((i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-3 bg-black/[0.06] rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminEventsPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin") router.replace("/dashboard");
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

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Calendar size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Events</h1>
          <p className="text-sm text-muted-foreground mt-0.5">All events across all tenants</p>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-black/[0.02]">
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Event
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Organizer
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Tenant
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Attendees
              </th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              [0, 1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-sm text-muted-foreground">
                  No events found.
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr
                  key={event.id}
                  className="hover:bg-black/[0.01] transition-colors"
                >
                  <td className="px-6 py-4">
                    <p className="font-medium text-foreground">{event.name}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-foreground">{event.organizerName ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{event.organizerEmail}</p>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">
                    {event.tenantId ? (
                      <span className="font-mono text-xs">{event.tenantId.slice(0, 8)}…</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={[
                        "inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize",
                        statusBadge(event.status),
                      ].join(" ")}
                    >
                      <span className={["w-1.5 h-1.5 rounded-full", statusDot(event.status)].join(" ")} />
                      {event.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">
                    {event.attendeeCount.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/admin/events/${event.id}`}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
