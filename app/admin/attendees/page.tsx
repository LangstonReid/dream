"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";

import { useAuth } from "@/lib/hooks/use-auth";
import type { AdminAttendee } from "@/app/api/admin/attendees/route";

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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminAttendeesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [attendees, setAttendees] = useState<AdminAttendee[]>([]);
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
    fetch("/api/admin/attendees")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAttendees(json.data ?? []);
        else setError("Could not load attendees.");
      })
      .catch(() => setError("Could not load attendees."))
      .finally(() => setLoading(false));
  }, [profile]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Users size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Attendees</h1>
          <p className="text-sm text-muted-foreground mt-0.5">All attendees across all tenants</p>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-border rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="border-b border-border bg-black/[0.02]">
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Name
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Email
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Occupation
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Event
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Tenant
              </th>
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
            ) : attendees.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-12 text-center text-sm text-muted-foreground"
                >
                  No attendees found.
                </td>
              </tr>
            ) : (
              attendees.map((a) => (
                <tr key={a.id} className="hover:bg-black/[0.01] transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{a.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{a.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">{a.occupation ?? "—"}</td>
                  <td className="px-4 py-3 text-foreground">{a.eventName || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.tenantId ? (
                      <span className="font-mono text-xs">{a.tenantId.slice(0, 8)}…</span>
                    ) : (
                      "—"
                    )}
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
