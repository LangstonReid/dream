"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  Eye,
  PencilLine,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { Button } from "@/components/atoms/button";
import { CreateMatchModal } from "@/components/organisms/create-match-modal/create-match-modal";
import { MatchDetailModal } from "@/components/organisms/match-detail-modal/match-detail-modal";
import {
  useAdminAttendees,
  useAdminMatchEmailStatuses,
  useAdminMatches,
  useNotifyAdminMatch,
} from "@/lib/hooks/use-admin";
import { useAuth } from "@/lib/hooks/use-auth";
import { queryKeys } from "@/lib/query-keys";
import type { Match } from "@/types/entities";

type Tab = "generate" | "past";

interface MatchPanelViewProps {
  eventId: string;
  /** Shown above the tabs when provided. The host page/modal typically renders
   *  its own chrome (back link, event title), so by default nothing is shown. */
  headerSlot?: React.ReactNode;
  /** Defaults to true. Set false to hide the Manual Match CTA when the host
   *  doesn't want to expose manual matching. */
  showManualMatchButton?: boolean;
}

/**
 * Reusable Match Panel used by both the organizer matches page and the
 * super admin event overlay. Owns the tab switching, AI suggestion flow,
 * past-matches table, and Manual Match modal for a given eventId.
 */
export function MatchPanelView({
  eventId,
  headerSlot,
  showManualMatchButton = true,
}: MatchPanelViewProps): React.ReactElement {
  const { data: adminAttendees = [], isLoading: attendeesLoading } =
    useAdminAttendees(eventId);
  const { data: existingMatches = [] } = useAdminMatches(eventId);
  const { data: emailStatuses = {} } = useAdminMatchEmailStatuses(eventId);

  const [tab, setTab] = useState<Tab>("generate");
  const [manualOpen, setManualOpen] = useState(false);

  const hasGivesOrDreams = adminAttendees.some(
    (e) => e.gives.length > 0 || e.dreams.length > 0,
  );
  const canManualMatch = adminAttendees.length >= 2 && hasGivesOrDreams;
  const canSuggest = canManualMatch;

  if (attendeesLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-10 w-full bg-black/5 rounded mb-4" />
        <div className="h-64 bg-black/5 rounded-xl" />
      </div>
    );
  }

  return (
    <div>
      {(headerSlot || showManualMatchButton) && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-6 border-b border-border">
          <div className="flex-1 min-w-0">{headerSlot}</div>
          {showManualMatchButton && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="primary"
                onClick={() => setManualOpen(true)}
                disabled={!canManualMatch}
                className="flex items-center gap-2"
              >
                <PencilLine size={16} />
                Manual Match
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-border mb-6">
        <TabButton
          active={tab === "generate"}
          onClick={() => setTab("generate")}
        >
          Generate Matches
        </TabButton>
        <TabButton active={tab === "past"} onClick={() => setTab("past")}>
          Past Matches
        </TabButton>
      </div>

      {tab === "generate" ? (
        <GenerateTab eventId={eventId} canSuggest={canSuggest} />
      ) : (
        <PastMatchesTab
          eventId={eventId}
          matches={existingMatches}
          attendees={adminAttendees}
          emailStatuses={emailStatuses}
        />
      )}

      <CreateMatchModal
        eventId={eventId}
        adminAttendees={adminAttendees}
        existingMatches={existingMatches}
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
      />
    </div>
  );
}

// ─── Tab button ───────────────────────────────────────────────────────────────

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "px-4 py-2.5 text-sm font-medium border-b-2 -mb-[1px] transition-colors",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

// ─── Tab 1: Generate Matches ──────────────────────────────────────────────────

function GenerateTab({
  eventId,
  canSuggest,
}: {
  eventId: string;
  canSuggest: boolean;
}): React.ReactElement {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [search, setSearch] = useState("");
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  const invalidateStats = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.stats(eventId),
    });
    if (user?.id) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.organizerStats(user.id),
      });
    }
  }, [eventId, user?.id, queryClient]);

  const findMatches = useCallback(async () => {
    setError(null);
    setEmptyMessage(null);
    setLoading(true);

    let current: AISuggestion[] = [];
    try {
      const pendingRes = await fetch(
        `/api/events/${eventId}/admin/ai-suggestions`,
      );
      const pendingJson = (await pendingRes.json()) as {
        success: boolean;
        data?: AISuggestion[];
        message?: string;
      };
      if (pendingJson.success) current = pendingJson.data ?? [];
    } catch {
      // swallow — generation attempt below will surface a clearer error
    }

    setLoading(false);
    setGenerating(true);
    try {
      const res = await fetch(`/api/events/${eventId}/admin/ai-suggestions`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AISuggestion[];
        message?: string;
      };
      if (!json.success) {
        setError(
          json.message ?? "Suggestions could not be loaded. Please try again.",
        );
        setSuggestions(current);
        setHasRun(true);
        return;
      }
      const generated = json.data ?? [];
      const seen = new Set(current.map((s) => s.id));
      const merged = [...current];
      for (const s of generated) if (!seen.has(s.id)) merged.push(s);
      merged.sort((a, b) => b.confidence - a.confidence);
      setSuggestions(merged);
      if (merged.length === 0) {
        setEmptyMessage(
          json.message ??
            "No new suggestions available. All possible pairs have already been matched or reviewed.",
        );
      }
      invalidateStats();
      setHasRun(true);
    } catch {
      setError("Suggestions could not be loaded. Please try again.");
      setHasRun(true);
    } finally {
      setGenerating(false);
    }
  }, [eventId, invalidateStats]);

  async function handleAccept(s: AISuggestion) {
    setProcessingIds((prev) => new Set(prev).add(s.id));
    try {
      const res = await fetch(
        `/api/events/${eventId}/admin/ai-suggestions/accept`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suggestionId: s.id }),
        },
      );
      const json = (await res.json()) as { success: boolean; message?: string };
      if (json.success) {
        toast.success("Match accepted. Both attendees have been notified.");
        setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
        invalidateStats();
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.matches(eventId),
        });
      } else {
        toast.error(json.message ?? "Failed to create match.");
      }
    } catch {
      toast.error("Failed to create match.");
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(s.id);
        return next;
      });
    }
  }

  async function handleDeny(s: AISuggestion) {
    setProcessingIds((prev) => new Set(prev).add(s.id));
    try {
      await fetch(`/api/events/${eventId}/admin/ai-suggestions/deny`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suggestionId: s.id }),
      });
      setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
      invalidateStats();
    } catch {
      // silent
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(s.id);
        return next;
      });
    }
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return suggestions;
    const q = search.toLowerCase();
    return suggestions.filter(
      (s) =>
        s.attendeeAName.toLowerCase().includes(q) ||
        s.attendeeBName.toLowerCase().includes(q) ||
        s.attendeeAGive.toLowerCase().includes(q) ||
        s.attendeeBDream.toLowerCase().includes(q),
    );
  }, [suggestions, search]);

  const isWorking = loading || generating;

  if (!hasRun && suggestions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24">
        <div className="mb-4 w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
          <Sparkles size={24} className="text-primary" />
        </div>
        <h2 className="text-lg font-semibold text-foreground mb-2">
          Ready to find matches
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mb-6">
          Our AI will scan everyone&apos;s Dreams and Gives and suggest the
          strongest pairings for you to review.
        </p>
        <Button
          variant="primary"
          size="md"
          onClick={findMatches}
          disabled={!canSuggest || isWorking}
          className="flex items-center gap-2"
        >
          {isWorking ? (
            <RefreshCw size={16} className="animate-spin" />
          ) : (
            <Sparkles size={16} />
          )}
          {isWorking ? "Finding matches…" : "Find Matches"}
        </Button>
        {!canSuggest && (
          <p className="text-xs text-muted-foreground mt-3 italic">
            Invite at least two attendees with Dreams or Gives to generate
            matches.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suggestions by name or keyword…"
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={findMatches}
          disabled={!canSuggest || isWorking}
          className="flex items-center gap-2 shrink-0"
        >
          <RefreshCw size={14} className={isWorking ? "animate-spin" : ""} />
          {isWorking ? "Finding matches…" : "Find More"}
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {!error && suggestions.length === 0 && emptyMessage && (
        <div className="text-center py-16">
          <p className="text-sm text-muted-foreground italic">{emptyMessage}</p>
        </div>
      )}

      {!error && suggestions.length > 0 && filtered.length === 0 && (
        <div className="text-center py-16">
          <p className="text-sm text-muted-foreground italic">
            No suggestions match your search.
          </p>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((s) => {
            const isProcessing = processingIds.has(s.id);
            return (
              <SuggestionCard
                key={s.id}
                suggestion={s}
                disabled={isProcessing}
                onAccept={() => handleAccept(s)}
                onDeny={() => handleDeny(s)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Suggestion card ──────────────────────────────────────────────────────────

function SuggestionCard({
  suggestion,
  disabled,
  onAccept,
  onDeny,
}: {
  suggestion: AISuggestion;
  disabled: boolean;
  onAccept: () => void;
  onDeny: () => void;
}): React.ReactElement {
  const pct = Math.round(Math.min(100, Math.max(0, suggestion.confidence)));
  return (
    <div className="bg-white border border-border rounded-xl p-5 space-y-4 hover:border-primary/30 transition-all">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Suggested Match
        </p>
        <MatchLikelihoodBadge percentage={pct} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Giver
          </p>
          <p className="font-semibold text-foreground text-sm">
            {suggestion.attendeeAName}
          </p>
          {suggestion.attendeeAOccupation && (
            <p className="text-xs text-muted-foreground mb-2">
              {suggestion.attendeeAOccupation}
            </p>
          )}
          <div className="mt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Give
            </p>
            <p className="text-sm text-foreground rounded-lg bg-green-50 border border-green-100 text-green-800 px-3 py-2 whitespace-pre-wrap break-words">
              {suggestion.attendeeAGive}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Receiver
          </p>
          <p className="font-semibold text-foreground text-sm">
            {suggestion.attendeeBName}
          </p>
          {suggestion.attendeeBOccupation && (
            <p className="text-xs text-muted-foreground mb-2">
              {suggestion.attendeeBOccupation}
            </p>
          )}
          <div className="mt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Dream
            </p>
            <p className="text-sm text-foreground rounded-lg bg-blue-50 border border-blue-100 text-blue-800 px-3 py-2 whitespace-pre-wrap break-words">
              {suggestion.attendeeBDream}
            </p>
          </div>
        </div>
      </div>

      {suggestion.reasoning && (
        <p className="text-xs text-muted-foreground italic border-t border-border pt-3">
          {suggestion.reasoning}
        </p>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button
          variant="primary"
          size="sm"
          onClick={onAccept}
          disabled={disabled}
          className="flex items-center gap-1.5 flex-1"
        >
          <Check size={14} />
          Accept
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onDeny}
          disabled={disabled}
          className="flex items-center gap-1.5 flex-1"
        >
          <X size={14} />
          Deny
        </Button>
      </div>
    </div>
  );
}

function MatchLikelihoodBadge({
  percentage,
}: {
  percentage: number;
}): React.ReactElement {
  const tone =
    percentage >= 80
      ? "bg-green-500/10 text-green-700 border-green-500/30"
      : percentage >= 60
        ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
        : "bg-zinc-500/10 text-zinc-700 border-zinc-500/30";
  return (
    <span
      className={[
        "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border",
        tone,
      ].join(" ")}
      title={`Match likelihood: ${percentage}%`}
    >
      <Sparkles size={12} />
      {percentage}% match
    </span>
  );
}

// ─── Tab 2: Past Matches ──────────────────────────────────────────────────────

type PastStatus = "pending" | "completed" | "declined";

interface PastRow {
  id: string;
  giverName: string;
  receiverName: string;
  createdAt: string;
  status: PastStatus;
  canRenotify: boolean;
}

function toPastRow(
  match: Match,
  attendeeNameMap: Map<string, string>,
): PastRow | null {
  if (!match.attendeeAId || !match.attendeeBId) return null;
  if (match.status === "deleted") return null;

  const giverId =
    match.direction === "a_gives_b" ? match.attendeeAId : match.attendeeBId;
  const receiverId =
    match.direction === "a_gives_b" ? match.attendeeBId : match.attendeeAId;

  const giverName = attendeeNameMap.get(giverId) ?? "Unknown";
  const receiverName = attendeeNameMap.get(receiverId) ?? "Unknown";

  let status: PastStatus;
  if (match.status === "accepted" || match.status === "unlocked") {
    status = "completed";
  } else if (match.status === "declined") {
    status = "declined";
  } else {
    status = "pending";
  }

  return {
    id: match.id,
    giverName,
    receiverName,
    createdAt: match.createdAt,
    status,
    canRenotify: match.status === "pending" || match.status === "notified",
  };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function PastStatusBadge({
  status,
}: {
  status: PastStatus;
}): React.ReactElement {
  const map: Record<PastStatus, { label: string; classes: string }> = {
    pending: {
      label: "Pending",
      classes: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    },
    completed: {
      label: "Completed",
      classes: "bg-green-500/10 text-green-700 border-green-500/30",
    },
    declined: {
      label: "Declined",
      classes: "bg-red-500/10 text-red-700 border-red-500/30",
    },
  };
  const cfg = map[status];
  return (
    <span
      className={[
        "inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border",
        cfg.classes,
      ].join(" ")}
    >
      {cfg.label}
    </span>
  );
}

function PastMatchesTab({
  eventId,
  matches,
  attendees,
  emailStatuses,
}: {
  eventId: string;
  matches: Match[];
  attendees: { attendee: { id: string; name: string } }[];
  emailStatuses: Record<string, { notifyCount: number }>;
}): React.ReactElement {
  const [search, setSearch] = useState("");
  const [renotifyingId, setRenotifyingId] = useState<string | null>(null);
  const [detailMatchId, setDetailMatchId] = useState<string | null>(null);
  const notify = useNotifyAdminMatch(eventId);

  const nameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of attendees) map.set(a.attendee.id, a.attendee.name);
    return map;
  }, [attendees]);

  const rows = useMemo(() => {
    const mapped = matches
      .map((m) => toPastRow(m, nameMap))
      .filter((r): r is PastRow => r !== null)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    if (!search.trim()) return mapped;
    const q = search.toLowerCase();
    return mapped.filter(
      (r) =>
        r.giverName.toLowerCase().includes(q) ||
        r.receiverName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q),
    );
  }, [matches, nameMap, search]);

  async function handleRenotify(matchId: string) {
    setRenotifyingId(matchId);
    try {
      const result = await notify.mutateAsync(matchId);
      toast.success(result.message);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to resend match email.",
      );
    } finally {
      setRenotifyingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search past matches by name or status…"
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
        />
      </div>

      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-black/[0.02]">
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Match Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Giver
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Receiver
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Notified
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-muted-foreground italic"
                  >
                    {search.trim()
                      ? "No matches found for your search."
                      : "No matches yet. Head to the Generate Matches tab to start pairing."}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setDetailMatchId(row.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailMatchId(row.id);
                      }
                    }}
                    tabIndex={0}
                    className="hover:bg-primary/[0.04] transition-colors cursor-pointer focus:outline-none focus:bg-primary/[0.04]"
                  >
                    <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <PastStatusBadge status={row.status} />
                    </td>
                    <td className="px-6 py-4 font-medium text-foreground">
                      {row.giverName}
                    </td>
                    <td className="px-6 py-4 text-foreground">
                      {row.receiverName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">
                        {emailStatuses[row.id]?.notifyCount ?? 0}
                      </span>
                    </td>
                    <td
                      className="px-6 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-3">
                      {row.canRenotify ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRenotify(row.id)}
                          disabled={renotifyingId === row.id}
                          className="inline-flex items-center gap-1.5"
                        >
                          <Send size={13} />
                          {renotifyingId === row.id ? "Sending…" : "Re-notify"}
                        </Button>
                      ) : null}
                        <button
                          type="button"
                          onClick={() => setDetailMatchId(row.id)}
                          className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                          title="View match details"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <MatchDetailModal
        isOpen={detailMatchId !== null}
        onClose={() => setDetailMatchId(null)}
        eventId={eventId}
        matchId={detailMatchId}
      />
    </div>
  );
}
