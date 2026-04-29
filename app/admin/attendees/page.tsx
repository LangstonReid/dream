"use client";

import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Heart,
  Mail,
  Phone,
  Quote,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { AdminAttendee } from "@/app/api/admin/attendees/route";
import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { Modal } from "@/components/atoms/modal";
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

function readableOccupation(value: string | null): string | null {
  if (!value) return null;
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function RowSkeleton(): React.ReactElement {
  return (
    <tr className="animate-pulse">
      {[1, 2, 3, 4, 5, 6].map((i) => (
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

// ─── Detail panel ────────────────────────────────────────────────────────────

function SubmissionList({
  kind,
  items,
}: {
  kind: "dream" | "give";
  items: AdminAttendee["dreams"];
}): React.ReactElement {
  const Icon = kind === "dream" ? Sparkles : Heart;
  const heading = kind === "dream" ? "Dreams" : "Gives";
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Icon size={13} className="text-primary shrink-0" />
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {heading} ({items.length})
        </p>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground/50 italic">
          No {heading.toLowerCase()} submitted.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-black/[0.03] border border-border/40 rounded-xl px-3.5 py-2.5"
            >
              <p className="text-sm text-foreground leading-snug mb-1.5">
                {item.description}
              </p>
              {(item.category || (item.tags && item.tags.length > 0)) && (
                <div className="flex flex-wrap gap-1.5">
                  {item.category && (
                    <Badge variant="primary" className="text-[10px]">
                      {item.category}
                    </Badge>
                  )}
                  {(item.tags ?? []).map((t) => (
                    <span
                      key={t}
                      className="text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AttendeeDetail({
  attendee,
}: {
  attendee: AdminAttendee;
}): React.ReactElement {
  const occupation = readableOccupation(attendee.occupation);
  return (
    <div className="space-y-5">
      {/* Profile header */}
      <div className="flex items-start gap-4">
        {attendee.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={attendee.photoUrl}
            alt={attendee.name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow shrink-0"
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white shadow shrink-0">
            <Avatar
              email={attendee.email}
              size="lg"
              className="w-full h-full"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-foreground text-lg leading-tight">
            {attendee.name}
          </h3>
          {occupation && (
            <p className="text-sm text-muted-foreground mt-0.5">{occupation}</p>
          )}
          <p className="text-xs text-muted-foreground/70 mt-1">
            {attendee.eventName} · joined {formatDate(attendee.createdAt)}
          </p>
        </div>
      </div>

      {/* Contact row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-black/[0.02] border border-border rounded-xl p-3">
        <a
          href={`mailto:${attendee.email}`}
          className="flex items-center gap-2 text-sm text-primary hover:underline font-medium"
        >
          <Mail size={13} className="shrink-0" />
          <span className="truncate">{attendee.email}</span>
        </a>
        {attendee.phone && (
          <a
            href={`tel:${attendee.phone.replace(/\s+/g, "")}`}
            className="flex items-center gap-2 text-sm text-primary hover:underline font-medium"
          >
            <Phone size={13} className="shrink-0" />
            <span className="truncate">{attendee.phone}</span>
          </a>
        )}
        {attendee.personalLink && (
          <a
            href={attendee.personalLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-primary hover:underline font-medium sm:col-span-2"
          >
            <ExternalLink size={13} className="shrink-0" />
            <span className="truncate">
              {attendee.personalLink.replace(/^https?:\/\//, "")}
            </span>
          </a>
        )}
      </div>

      {/* One-liner */}
      {attendee.oneLiner && (
        <div className="flex items-start gap-2 bg-white border border-border rounded-xl px-4 py-3">
          <Quote
            size={14}
            className="text-muted-foreground/50 shrink-0 mt-0.5"
          />
          <p className="text-sm text-foreground italic leading-snug">
            {attendee.oneLiner}
          </p>
        </div>
      )}

      {/* Spreadsheet meta — date joined, last activity, tenant */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="border border-border rounded-xl px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-0.5">
            Date Joined
          </p>
          <p className="text-foreground">{formatDate(attendee.createdAt)}</p>
        </div>
        <div className="border border-border rounded-xl px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-0.5">
            Last Activity
          </p>
          <p className="text-foreground">{formatDate(attendee.lastActivity)}</p>
        </div>
      </div>

      {/* Dreams + Gives */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SubmissionList kind="dream" items={attendee.dreams} />
        <SubmissionList kind="give" items={attendee.gives} />
      </div>
    </div>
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

  const [activeId, setActiveId] = useState<string | null>(null);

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

  const activeAttendee = useMemo(
    () => attendees.find((a) => a.id === activeId) ?? null,
    [attendees, activeId],
  );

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
            All attendees across all tenants. Click a row to view their full
            profile.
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
        <table className="w-full text-sm min-w-[820px]">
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
                Phone
              </th>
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
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              [0, 1, 2, 3, 4, 5].map((i) => <RowSkeleton key={i} />)
            ) : visible.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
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
                  onClick={() => setActiveId(a.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveId(a.id);
                    }
                  }}
                  tabIndex={0}
                  className="hover:bg-primary/[0.04] transition-colors cursor-pointer focus:outline-none focus:bg-primary/[0.04]"
                >
                  <td className="px-4 py-3 font-medium text-foreground">
                    {a.name}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{a.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {readableOccupation(a.occupation) ?? "—"}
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
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={activeAttendee !== null}
        onClose={() => setActiveId(null)}
        title="Attendee Profile"
        maxWidth="max-w-2xl"
      >
        {activeAttendee && <AttendeeDetail attendee={activeAttendee} />}
      </Modal>
    </div>
  );
}
