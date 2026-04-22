"use client";

import { Calendar, ChevronDown, ChevronUp, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminEvent } from "@/app/api/admin/events/route";
import { useAuth } from "@/lib/hooks/use-auth";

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

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function RowSkeleton(): React.ReactElement {
  return (
    <tr className="animate-pulse">
      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-3 bg-black/[0.06] rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

type SortKey = "name" | "createdAt" | "lastActivity" | "attendeeCount";
type SortDir = "asc" | "desc";

function SortableHeader({
  label,
  columnKey,
  sortKey,
  sortDir,
  onSort,
  align = "left",
}: {
  label: string;
  columnKey: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
}): React.ReactElement {
  const isActive = sortKey === columnKey;
  return (
    <th
      className={[
        "px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider",
        align === "right" ? "text-right" : "text-left",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={[
          "inline-flex items-center gap-1 hover:text-foreground transition-colors",
          align === "right" ? "flex-row-reverse" : "",
          isActive ? "text-foreground" : "",
        ].join(" ")}
      >
        {label}
        {isActive &&
          (sortDir === "asc" ? (
            <ChevronUp size={12} />
          ) : (
            <ChevronDown size={12} />
          ))}
      </button>
    </th>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminEventsPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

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

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      // Date columns default to newest-first; text columns to A–Z.
      setSortDir(
        key === "createdAt" || key === "lastActivity" ? "desc" : "asc",
      );
    }
  }

  const visible = useMemo(() => {
    let rows = events;

    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          (e.organizerName?.toLowerCase().includes(q) ?? false) ||
          e.organizerEmail.toLowerCase().includes(q),
      );
    }

    if (statusFilter !== "all") {
      rows = rows.filter((e) => e.status === statusFilter);
    }

    const sorted = [...rows].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "createdAt":
          cmp =
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case "lastActivity":
          cmp =
            new Date(a.lastActivity).getTime() -
            new Date(b.lastActivity).getTime();
          break;
        case "attendeeCount":
          cmp = a.attendeeCount - b.attendeeCount;
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [events, search, statusFilter, sortKey, sortDir]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of events) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return counts;
  }, [events]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Calendar size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Events
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            All events across all tenants
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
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
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm px-3 py-2.5 rounded-xl border border-border bg-white text-foreground cursor-pointer focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
        >
          <option value="all">All statuses ({events.length})</option>
          {["active", "draft", "archived"].map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)} ({statusCounts[s] ?? 0})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[960px]">
            <thead>
              <tr className="border-b border-border bg-black/[0.02]">
                <SortableHeader
                  label="Event"
                  columnKey="name"
                  sortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Organizer
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <SortableHeader
                  label="Attendees"
                  columnKey="attendeeCount"
                  sortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Date Created"
                  columnKey="createdAt"
                  sortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Last Activity"
                  columnKey="lastActivity"
                  sortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                [0, 1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)
              ) : visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-sm text-muted-foreground italic"
                  >
                    {events.length === 0
                      ? "No events found."
                      : "No events match your filters."}
                  </td>
                </tr>
              ) : (
                visible.map((event) => (
                  <tr
                    key={event.id}
                    className="hover:bg-black/[0.01] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <p className="font-medium text-foreground">
                        {event.name}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-foreground">
                        {event.organizerName ?? "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {event.organizerEmail}
                      </p>
                    </td>
                    <td className="px-6 py-4">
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
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {event.attendeeCount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                      {formatDate(event.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                      {formatDate(event.lastActivity)}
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
    </div>
  );
}
