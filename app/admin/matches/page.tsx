"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Plus } from "lucide-react";

import { useAuth } from "@/lib/hooks/use-auth";
import { Button } from "@/components/atoms/button/button";
import { AdminCreateMatchModal } from "@/components/organisms/admin-create-match-modal/admin-create-match-modal";
import type { AdminMatch } from "@/app/api/admin/matches/route";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string): string {
  if (status === "unlocked") return "text-yellow-700 bg-yellow-400/15 border-yellow-400/40";
  if (status === "accepted") return "text-green-600 bg-green-500/10 border-green-500/20";
  if (status === "pending") return "text-yellow-600 bg-yellow-500/10 border-yellow-500/20";
  if (status === "declined") return "text-red-500 bg-red-500/10 border-red-500/20";
  if (status === "notified") return "text-blue-600 bg-blue-500/10 border-blue-500/20";
  return "text-zinc-500 bg-zinc-500/10 border-zinc-500/20";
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

export default function AdminMatchesPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const [matches, setMatches] = useState<AdminMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchModalOpen, setMatchModalOpen] = useState(false);

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin") router.replace("/dashboard");
  }, [user, profile, router]);

  const loadMatches = useCallback(() => {
    if (!profile || profile.userRole !== "super_admin") return;
    setLoading(true);
    fetch("/api/admin/matches")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setMatches(json.data ?? []);
        else setError("Could not load matches.");
      })
      .catch(() => setError("Could not load matches."))
      .finally(() => setLoading(false));
  }, [profile]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ArrowLeftRight size={20} className="text-muted-foreground" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Matches</h1>
            <p className="text-sm text-muted-foreground mt-0.5">All matches across all tenants</p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={() => setMatchModalOpen(true)}
          className="flex items-center gap-1.5"
        >
          <Plus size={14} />
          Create Match
        </Button>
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
                Giver
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Receiver
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Event
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Tenant
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              [0, 1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)
            ) : matches.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-sm text-muted-foreground">
                  No matches found.
                </td>
              </tr>
            ) : (
              matches.map((match) => (
                <tr key={match.id} className="hover:bg-black/[0.01] transition-colors">
                  <td className="px-6 py-4 font-medium text-foreground">{match.giverName}</td>
                  <td className="px-6 py-4 text-foreground">{match.receiverName}</td>
                  <td className="px-6 py-4 text-muted-foreground">{match.eventName || "—"}</td>
                  <td className="px-6 py-4 text-muted-foreground">
                    {match.tenantId ? (
                      <span className="font-mono text-xs">{match.tenantId.slice(0, 8)}…</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={[
                        "inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize",
                        statusBadge(match.status),
                      ].join(" ")}
                    >
                      {match.status}
                    </span>
                  </td>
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
        onSuccess={loadMatches}
      />
    </div>
  );
}
