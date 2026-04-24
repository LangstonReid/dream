"use client";

import { ChevronDown, ChevronUp, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminAttendee } from "@/app/api/admin/attendees/route";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function CountBadge({
  count,
  color,
}: {
  count: number;
  color: "blue" | "orange";
}): React.ReactElement {
  const cls =
    color === "blue"
      ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
      : "bg-orange-500/10 text-orange-600 border-orange-500/20";
  return (
    <span
      className={[
        "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-semibold rounded-full border",
        cls,
      ].join(" ")}
    >
      {count}
    </span>
  );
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
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <td key={i} className="px-4 py-4">
          <div className="h-3 bg-black/[0.06] rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

type SortKey = "name" | "email" | "createdAt" | "lastActivity";
type SortDir = "asc" | "desc";

function SortableHeader({
  label,
  columnKey,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string;
  columnKey: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
}): React.ReactElement {
  const isActive = sortKey === columnKey;
  return (
    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={[
          "inline-flex items-center gap-1 hover:text-foreground transition-colors",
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

export default function AdminAttendeesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [attendees, setAttendees] = useState<AdminAttendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    if (!profile || profile.userRole !== "super_admin") return;
    setLoading(true);
    fetch("/api/admin/attendees")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAttendees(json.data ?? []);
        else setError("Could not load attendees.");
      })
      .catch(() => setError("Could not load attendees."))
      .finally(() => setLoading(false));
  }, [profile]);

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "createdAt" || key === "lastActivity" ? "desc" : "asc",
      );
    }
  }

  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of attendees) {
      if (a.eventId && a.eventName) map.set(a.eventId, a.eventName);
    }
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [attendees]);

  const visible = useMemo(() => {
    let rows = attendees;

    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (a) =>
          a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q),
      );
    }

    if (eventFilter !== "all") {
      rows = rows.filter((a) => a.eventId === eventFilter);
    }

    const sorted = [...rows].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "email":
          cmp = a.email.localeCompare(b.email);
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
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [attendees, search, eventFilter, sortKey, sortDir]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Users size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Attendees
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            All attendees across all tenants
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
            placeholder="Search by name or email…"
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
          />
        </div>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="text-sm px-3 py-2.5 rounded-xl border border-border bg-white text-foreground cursor-pointer focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 max-w-[240px]"
        >
          <option value="all">All events ({attendees.length})</option>
          {eventOptions.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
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
      <div className="bg-white border border-border rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-sm min-w-[1100px]">
          <thead>
            <tr className="border-b border-border bg-black/[0.02]">
              <SortableHeader
                label="Name"
                columnKey="name"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Email"
                columnKey="email"
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Occupation
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Event
              </th>
              <SortableHeader
                label="Date Joined"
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
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Dreams
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Gives
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              [0, 1, 2, 3, 4, 5].map((i) => <RowSkeleton key={i} />)
            ) : visible.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-6 py-12 text-center text-sm text-muted-foreground italic"
                >
                  {attendees.length === 0
                    ? "No attendees found."
                    : "No attendees match your filters."}
                </td>
              </tr>
            ) : (
              visible.map((a) => (
                <tr
                  key={a.id}
                  className="hover:bg-black/[0.01] transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-foreground">
                    {a.name}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{a.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.occupation ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-foreground">
                    {a.eventName || "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {formatDate(a.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {formatDate(a.lastActivity)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <CountBadge count={a.dreams.length} color="blue" />
                      {a.dreams.length > 0 && (
                        <span
                          className="text-xs text-muted-foreground truncate max-w-[140px]"
                          title={a.dreams.map((d) => d.description).join("; ")}
                        >
                          {a.dreams[0].description.length > 30
                            ? `${a.dreams[0].description.slice(0, 30)}…`
                            : a.dreams[0].description}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <CountBadge count={a.gives.length} color="orange" />
                      {a.gives.length > 0 && (
                        <span
                          className="text-xs text-muted-foreground truncate max-w-[140px]"
                          title={a.gives.map((g) => g.description).join("; ")}
                        >
                          {a.gives[0].description.length > 30
                            ? `${a.gives[0].description.slice(0, 30)}…`
                            : a.gives[0].description}
                        </span>
                      )}
                    </div>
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
