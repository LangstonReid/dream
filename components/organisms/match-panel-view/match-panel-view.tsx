"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  ChevronRight,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import type { NeedsManualMatch } from "@/app/api/events/[id]/admin/needs-manual-match/route";
import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { Popover } from "@/components/atoms/popover";
import { ManualMatchWorkflow } from "@/components/organisms/manual-match-workflow/manual-match-workflow";
import { MatchDetailModal } from "@/components/organisms/match-detail-modal/match-detail-modal";
import {
  MAX_COMPLETED_RUNS_PER_WINDOW,
  type RunAllowance,
} from "@/lib/ai-matching/run-allowance";
import { fill } from "@/lib/copy/account";
import { eventClosed } from "@/lib/copy/event-closed";
import { bulkAccept, matchFilters, matchRows } from "@/lib/copy/matches";
import {
  matchingBalance,
  matchingReadiness,
  matchingRunStage,
} from "@/lib/copy/matching";
import {
  useAdminAttendees,
  useAdminMatchEmailStatuses,
  useAdminMatches,
  useNotifyAdminMatch,
} from "@/lib/hooks/use-admin";
import { useAuth } from "@/lib/hooks/use-auth";
import { useBulkAcceptJob } from "@/lib/hooks/use-bulk-accept-job";
import {
  useMatchingReadiness,
  useNeedsManualMatch,
} from "@/lib/hooks/use-events";
import { useMatchingRun } from "@/lib/hooks/use-matching-run";
import { newerRun } from "@/lib/organizer/matching-run-progress";
import { roleLabel } from "@/lib/organizer/vocabulary";
import { queryKeys } from "@/lib/query-keys";
import type { Attendee, Match, MatchingRun } from "@/types/entities";

type Tab = "generate" | "past";
type BulkAction = "accept" | "deny" | null;

interface MatchPanelViewProps {
  eventId: string;
  /** Shown above the tabs when provided. The host page/modal typically renders
   *  its own chrome (back link, event title), so by default nothing is shown. */
  headerSlot?: React.ReactNode;
  /** Defaults to the generate tab for organizer pages. */
  initialTab?: Tab;
  /** Defaults to "Manual Match"; host pages can align wording to their UI. */
  manualMatchLabel?: string;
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
  initialTab = "generate",
  manualMatchLabel = "Manual Match",
  showManualMatchButton = true,
}: MatchPanelViewProps): React.ReactElement {
  const { data: adminAttendees = [], isLoading: attendeesLoading } =
    useAdminAttendees(eventId);
  const { data: existingMatches = [] } = useAdminMatches(eventId);
  const { data: emailStatuses = {} } = useAdminMatchEmailStatuses(eventId);

  const [tab, setTab] = useState<Tab>(initialTab);
  const [manualOpen, setManualOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(initialTab === "generate");
  const [suggestionCount, setSuggestionCount] = useState<number | null>(null);

  useEffect(() => {
    setTab(initialTab);
    if (initialTab === "generate") setAiModalOpen(true);
  }, [initialTab]);

  const refreshSuggestionCount = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/events/${eventId}/admin/ai-suggestions`,
      );
      const json = (await response.json()) as {
        success: boolean;
        data?: AISuggestion[];
      };
      if (json.success) setSuggestionCount(json.data?.length ?? 0);
    } catch {
      setSuggestionCount(null);
    }
  }, [eventId]);

  useEffect(() => {
    refreshSuggestionCount();
  }, [refreshSuggestionCount]);

  const hasDreams = adminAttendees.some((e) => e.dreams.length > 0);
  const hasGives = adminAttendees.some((e) => e.gives.length > 0);
  const canManualMatch = adminAttendees.length >= 2 && hasDreams && hasGives;
  const canSuggest = canManualMatch;
  const activeMatches = existingMatches.filter(
    (match) => match.status !== "deleted" && match.status !== "declined",
  );
  const archivedMatches = existingMatches.filter(
    (match) => match.status === "declined",
  );

  if (attendeesLoading) {
    return (
      <div className="animate-pulse">
        <div className="mb-4 h-10 w-full rounded bg-surface-3" />
        <div className="h-64 rounded-xl bg-surface-3" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {headerSlot && <div className="min-w-0">{headerSlot}</div>}

      <section className="rounded-lg border border-border bg-surface px-4 py-4 shadow-[var(--card-shadow)] sm:px-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-text-faint font-heading">
              Event Matches
            </p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="text-3xl font-bold leading-none text-heading font-heading">
                {activeMatches.length}
              </span>
              <span className="text-sm text-muted-foreground">active</span>
              <span className="text-xl font-bold text-text-faint">·</span>
              <span className="text-2xl font-bold leading-none text-text-faint">
                {archivedMatches.length}
              </span>
              <span className="text-sm text-muted-foreground">archived</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setTab("generate");
                setAiModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2.5 rounded-sm bg-brand-navy px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              <Users size={16} />
              Suggested matches
              {suggestionCount !== null && (
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-teal px-2 text-xs font-bold text-brand-navy">
                  {suggestionCount}
                </span>
              )}
            </button>
            {showManualMatchButton && (
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                disabled={!canManualMatch}
                className="inline-flex items-center justify-center gap-2 rounded-sm border border-border-strong bg-surface-2 px-4 py-2.5 text-sm font-bold text-foreground shadow-sm transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={16} />
                {manualMatchLabel}
              </button>
            )}
          </div>
        </div>
      </section>

      {tab === "past" ? (
        <PastMatchesTab
          eventId={eventId}
          matches={existingMatches}
          attendees={adminAttendees}
          emailStatuses={emailStatuses}
        />
      ) : null}

      <Modal
        isOpen={aiModalOpen}
        onClose={() => {
          setAiModalOpen(false);
          setTab("past");
          refreshSuggestionCount();
        }}
        maxWidth="max-w-5xl"
        className="rounded-xl"
      >
        <GenerateTab
          eventId={eventId}
          canSuggest={canSuggest}
          acceptedCount={activeMatches.length}
          onSuggestionCountChange={setSuggestionCount}
          onClose={() => {
            setAiModalOpen(false);
            setTab("past");
            refreshSuggestionCount();
          }}
        />
      </Modal>

      <ManualMatchWorkflow
        eventId={eventId}
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
      />
    </div>
  );
}

// ─── Tab button ───────────────────────────────────────────────────────────────

// ─── Suggestions modal ─────────────────────────────────────────────────────

/**
 * Where the event stands against the matching gate: people ready out of the
 * 20 needed, runs left in the rolling 7 days, and when the next run opens
 * (FR-MAT-1, FR-MAT-2).
 */
function ReadinessNote({
  readiness,
  className = "",
}: {
  readiness: RunAllowance;
  className?: string;
}): React.ReactElement {
  if (readiness.refusal === "event_closed") {
    return (
      <p className={`text-xs text-muted-foreground ${className}`}>
        {eventClosed.api.matchingRefused}
      </p>
    );
  }
  const lines = [
    readiness.refusal === "not_enough_ready"
      ? fill(matchingReadiness.progress, {
          ready: readiness.readyCount,
          required: readiness.requiredCount,
        })
      : null,
    // What "ready" means, so the organizer knows who is holding them back.
    readiness.refusal === "not_enough_ready"
      ? fill(matchingReadiness.notEnoughReady, {
          required: readiness.requiredCount,
        })
      : null,
    fill(matchingReadiness.runsLeft, {
      left: readiness.runsLeft,
      total: MAX_COMPLETED_RUNS_PER_WINDOW,
    }),
    readiness.nextAvailableAt
      ? fill(matchingReadiness.nextRun, {
          when: new Date(readiness.nextAvailableAt).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }),
        })
      : null,
  ].filter((line): line is string => line !== null);
  return (
    <div className={`space-y-0.5 text-xs text-muted-foreground ${className}`}>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

/** People still under 3 matches after the latest run (FR-MAT-4). */
function NeedsManualMatchNote({
  people,
}: {
  people: NeedsManualMatch[];
}): React.ReactElement | null {
  if (people.length === 0) return null;
  return (
    <details className="border border-border bg-surface px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium text-foreground">
        {matchingBalance.needsManualTitle}
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {people.length === 1
            ? matchingBalance.needsManualSummaryOne
            : fill(matchingBalance.needsManualSummary, { n: people.length })}
        </span>
      </summary>
      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm">
        {people.map((person) => (
          <li
            key={person.attendeeId}
            className="flex items-center justify-between gap-4"
          >
            <span className="truncate text-foreground">{person.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {fill(matchingBalance.needsManualRow, {
                count: person.matchCount,
              })}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function GenerateTab({
  eventId,
  canSuggest,
  acceptedCount,
  onSuggestionCountChange,
  onClose,
}: {
  eventId: string;
  canSuggest: boolean;
  acceptedCount: number;
  onSuggestionCountChange?: (count: number) => void;
  onClose?: () => void;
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
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<
    Set<string>
  >(new Set());
  const [bulkAction, setBulkAction] = useState<BulkAction>(null);
  const [acceptedDelta, setAcceptedDelta] = useState(0);
  const previousAcceptedCountRef = useRef(acceptedCount);
  const [activeRun, setActiveRun] = useState<MatchingRun | null>(null);
  const readinessQuery = useMatchingReadiness(eventId);
  const readiness = readinessQuery.data;
  const needsManual = useNeedsManualMatch(eventId).data ?? [];
  // The server enforces the gate. The button only mirrors it, and waits for
  // the first answer rather than guessing.
  const gateOpen = readiness ? readiness.canStart : false;

  const invalidateStats = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.stats(eventId),
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.matchingReadiness(eventId),
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.needsManualMatch(eventId),
    });
    if (user?.id) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.organizerStats(user.id),
      });
    }
  }, [eventId, user?.id, queryClient]);

  const loadSuggestions = useCallback(async (): Promise<AISuggestion[]> => {
    try {
      const response = await fetch(
        `/api/events/${eventId}/admin/ai-suggestions`,
      );
      const json = (await response.json()) as {
        success: boolean;
        data?: AISuggestion[];
        message?: string;
      };
      if (!json.success)
        throw new Error(json.message ?? "Failed to load suggestions.");
      const next = json.data ?? [];
      setSuggestions(next);
      onSuggestionCountChange?.(next.length);
      setHasRun((previous) => previous || next.length > 0);
      return next;
    } catch {
      return [];
    }
  }, [eventId, onSuggestionCountChange]);

  useEffect(() => {
    setLoading(true);
    loadSuggestions().finally(() => setLoading(false));
  }, [loadSuggestions]);

  useEffect(() => {
    setSelectedSuggestionIds((current) => {
      const visibleIds = new Set(
        suggestions.map((suggestion) => suggestion.id),
      );
      const next = new Set<string>();
      for (const id of current) {
        if (visibleIds.has(id)) next.add(id);
      }
      return next;
    });
  }, [suggestions]);

  useEffect(() => {
    const serverIncrease = Math.max(
      0,
      acceptedCount - previousAcceptedCountRef.current,
    );
    previousAcceptedCountRef.current = acceptedCount;

    if (serverIncrease === 0) return;

    setAcceptedDelta((count) => Math.max(0, count - serverIncrease));
  }, [acceptedCount]);

  const findMatches = useCallback(async () => {
    setError(null);
    setEmptyMessage(null);
    setGenerating(true);
    try {
      await loadSuggestions();
      const res = await fetch(`/api/events/${eventId}/admin/ai-matching-runs`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: MatchingRun;
        message?: string;
      };
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Matching could not be started.");
      }

      let run = json.data;
      setActiveRun(run);
      // The poll that feeds the progress bar only runs while the newest run it
      // knows is active. Read the new run now, so it starts at once.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.events.matchingRun(eventId),
      });
      while (!["completed", "failed"].includes(run.status)) {
        const advanceResponse = await fetch(
          `/api/events/${eventId}/admin/ai-matching-runs/${run.id}/advance`,
          { method: "POST" },
        );
        const advanceJson = (await advanceResponse.json()) as {
          success: boolean;
          data?: MatchingRun;
          message?: string;
        };
        if (!advanceJson.success || !advanceJson.data) {
          throw new Error(
            advanceJson.message ?? "Matching progress could not be updated.",
          );
        }
        run = advanceJson.data;
        setActiveRun(run);
        if (run.status === "scoring" || run.processedCandidates > 0) {
          await loadSuggestions();
        }
      }

      const surfaced = await loadSuggestions();
      if (run.status === "failed") {
        setError(
          run.errorMessage ??
            "The matching run finished with errors. Completed suggestions are still available.",
        );
      } else if (surfaced.length === 0) {
        setEmptyMessage(
          "No suggestions reached this event's surfacing threshold. Lower-scoring results remain stored for calibration.",
        );
      }
      invalidateStats();
      setHasRun(true);
    } catch (runError) {
      setError(
        runError instanceof Error
          ? runError.message
          : "Suggestions could not be loaded. Please try again.",
      );
      setHasRun(true);
    } finally {
      setGenerating(false);
    }
  }, [eventId, invalidateStats, loadSuggestions, queryClient]);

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
        toast.success("Match accepted.");
        setSuggestions((prev) => {
          const next = prev.filter((x) => x.id !== s.id);
          onSuggestionCountChange?.(next.length);
          return next;
        });
        setSelectedSuggestionIds((prev) => {
          const next = new Set(prev);
          next.delete(s.id);
          return next;
        });
        setAcceptedDelta((count) => count + 1);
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
      const response = await fetch(
        `/api/events/${eventId}/admin/ai-suggestions/deny`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suggestionId: s.id }),
        },
      );
      const json = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!json.success)
        throw new Error(json.message ?? "Failed to deny suggestion.");
      setSuggestions((prev) => {
        const next = prev.filter((x) => x.id !== s.id);
        onSuggestionCountChange?.(next.length);
        return next;
      });
      setSelectedSuggestionIds((prev) => {
        const next = new Set(prev);
        next.delete(s.id);
        return next;
      });
      invalidateStats();
    } catch (denyError) {
      toast.error(
        denyError instanceof Error
          ? denyError.message
          : "Failed to deny suggestion.",
      );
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
  // A run that finishes while this page is open, or that was started before it
  // was refreshed, still brings in its suggestions.
  const { run: polledRun } = useMatchingRun(eventId, {
    onFinished: () => void loadSuggestions(),
  });
  // The reply to this page's own calls can be minutes apart, since an advance
  // call now works for a time budget. The poll is every few seconds: show
  // whichever read is newer.
  const shownRun = newerRun(activeRun, polledRun);
  const bulkJob = useBulkAcceptJob(eventId, {
    onFinished: () => void loadSuggestions(),
  });
  const isBulkWorking = bulkAction !== null || bulkJob.active;
  const visibleAcceptedCount = acceptedCount + acceptedDelta;
  const selectedFilteredSuggestions = filtered.filter((suggestion) =>
    selectedSuggestionIds.has(suggestion.id),
  );
  const selectedFilteredCount = selectedFilteredSuggestions.length;
  const allFilteredSelected =
    filtered.length > 0 &&
    filtered.every((suggestion) => selectedSuggestionIds.has(suggestion.id));

  function toggleFilteredSelection() {
    setSelectedSuggestionIds((current) => {
      const next = new Set(current);
      if (allFilteredSelected) {
        for (const suggestion of filtered) next.delete(suggestion.id);
      } else {
        for (const suggestion of filtered) next.add(suggestion.id);
      }
      return next;
    });
  }

  function toggleSuggestionSelection(suggestionId: string) {
    setSelectedSuggestionIds((current) => {
      const next = new Set(current);
      if (next.has(suggestionId)) next.delete(suggestionId);
      else next.add(suggestionId);
      return next;
    });
  }

  async function acceptSelectedSuggestions() {
    if (selectedFilteredSuggestions.length === 0 || isBulkWorking) return;
    setBulkAction("accept");
    try {
      // The server works through them in the background, so this page can close.
      await bulkJob.start(selectedFilteredSuggestions.map((s) => s.id));
      setSelectedSuggestionIds(new Set());
      toast.success(
        fill(bulkAccept.started, { n: selectedFilteredSuggestions.length }),
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : bulkAccept.startFailed,
      );
    } finally {
      setBulkAction(null);
    }
  }

  async function denySelectedSuggestions() {
    if (selectedFilteredSuggestions.length === 0 || isBulkWorking) return;
    setBulkAction("deny");
    try {
      for (const suggestion of selectedFilteredSuggestions) {
        await handleDeny(suggestion);
      }
    } finally {
      setBulkAction(null);
    }
  }

  if (!hasRun && suggestions.length === 0) {
    return (
      <div className="space-y-4">
        <AiModalHeader
          pendingCount={0}
          acceptedCount={visibleAcceptedCount}
          onClose={onClose}
        />
        <div className="flex flex-col items-center justify-center rounded-md border border-border bg-surface-2 px-5 py-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-navy text-primary-foreground shadow-md">
            <Users size={20} />
          </div>
          <h2 className="mb-2 text-xl font-bold text-foreground">
            Ready to find matches
          </h2>
          <p className="mb-5 max-w-md text-sm text-muted-foreground">
            We read everyone&apos;s dreams and gives and suggest the strongest
            pairings for you to review.
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={findMatches}
            disabled={!canSuggest || !gateOpen || isWorking}
            className="flex items-center gap-2 rounded-sm px-5"
          >
            {isWorking ? (
              <RefreshCw size={16} className="animate-spin" />
            ) : (
              <Users size={16} />
            )}
            {generating
              ? "Finding matches…"
              : loading
                ? "Loading suggestions…"
                : "Find Matches"}
          </Button>
          {readiness ? (
            <ReadinessNote readiness={readiness} className="mt-3" />
          ) : readinessQuery.isError ? (
            <p className="mt-3 text-xs text-destructive">
              {matchingReadiness.loadFailed}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AiModalHeader
        pendingCount={suggestions.length}
        acceptedCount={visibleAcceptedCount}
        onClose={onClose}
      />

      <div className="-mx-6 border-y border-border bg-surface-2 px-5 py-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <button
            type="button"
            onClick={toggleFilteredSelection}
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-border-strong bg-surface px-3.5 py-2 text-sm font-bold text-foreground"
          >
            <Check size={16} />
            {allFilteredSelected ? "Deselect all" : "Select all"}
          </button>
          <span className="text-sm text-muted-foreground">
            {selectedFilteredCount} selected
          </span>
          <Button
            variant="primary"
            size="sm"
            onClick={acceptSelectedSuggestions}
            disabled={selectedFilteredCount === 0 || isWorking || isBulkWorking}
            className="rounded-sm bg-primary px-4 text-primary-foreground hover:opacity-90"
          >
            {bulkAction === "accept" ? (
              <RefreshCw size={14} className="mr-2 animate-spin" />
            ) : (
              <Check size={14} className="mr-2" />
            )}
            {bulkAction === "accept" ? "Accepting..." : "Accept selected"}
          </Button>
          <button
            type="button"
            onClick={denySelectedSuggestions}
            disabled={selectedFilteredCount === 0 || isWorking || isBulkWorking}
            className="inline-flex items-center justify-center rounded-sm px-3.5 py-2 text-sm font-bold text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkAction === "deny"
              ? matchRows.skipping
              : matchRows.skip_selected}
          </button>
          <Button
            variant="primary"
            size="sm"
            onClick={findMatches}
            disabled={!canSuggest || !gateOpen || isWorking || isBulkWorking}
            className="rounded-sm bg-primary px-4 text-primary-foreground hover:opacity-90"
          >
            <RefreshCw
              size={14}
              className={isWorking ? "mr-2 animate-spin" : "mr-2"}
            />
            {generating
              ? "Finding matches…"
              : loading
                ? "Loading suggestions…"
                : "Find More"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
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
            className="w-full rounded-sm border border-border bg-surface py-2 pl-9 pr-4 text-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {readiness && !readiness.canStart ? (
        <ReadinessNote readiness={readiness} />
      ) : null}
      {!readiness && readinessQuery.isError ? (
        <p className="text-xs text-destructive">
          {matchingReadiness.loadFailed}
        </p>
      ) : null}

      <NeedsManualMatchNote people={needsManual} />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {shownRun && generating && (
        <div className="border border-border bg-surface px-4 py-3">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium capitalize text-foreground">
              {shownRun.status === "embedding"
                ? "Preparing semantic context"
                : shownRun.status === "retrieving"
                  ? "Shortlisting exact pairs"
                  : shownRun.status === "scoring"
                    ? "Scoring helpfulness"
                    : shownRun.status === "explaining"
                      ? matchingRunStage.explaining
                      : "Starting matching run"}
            </span>
            {shownRun.status === "explaining" ? null : (
              <span className="text-xs tabular-nums text-muted-foreground">
                {shownRun.processedCandidates}/{shownRun.totalCandidates}
              </span>
            )}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden bg-surface-3">
            {shownRun.status === "explaining" ? (
              // Scoring is done, so a count would read 100%. The notes have no
              // total to count against: show that work is going on instead.
              <div className="h-full w-full bg-primary/60 motion-safe:animate-pulse" />
            ) : (
              <div
                className="h-full bg-primary transition-[width]"
                style={{
                  width: `${shownRun.totalCandidates > 0 ? Math.round((shownRun.processedCandidates / shownRun.totalCandidates) * 100) : 4}%`,
                }}
              />
            )}
          </div>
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
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((s) => {
            const isProcessing = processingIds.has(s.id);
            return (
              <SuggestionCard
                key={s.id}
                suggestion={s}
                selected={selectedSuggestionIds.has(s.id)}
                disabled={isProcessing}
                onToggleSelected={() => toggleSuggestionSelection(s.id)}
                onAccept={() => handleAccept(s)}
                onDeny={() => handleDeny(s)}
              />
            );
          })}
        </div>
      )}

      <div className="-mx-6 mt-4 flex flex-col gap-3 border-t border-border bg-surface-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {suggestions.length} pending · {visibleAcceptedCount} created
        </p>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex justify-center rounded-sm border border-border-strong bg-surface px-6 py-2.5 text-sm font-bold text-foreground shadow-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function AiModalHeader({
  pendingCount,
  acceptedCount,
  onClose,
}: {
  pendingCount: number;
  acceptedCount: number;
  onClose?: () => void;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-primary-foreground shadow-md">
          <Users size={20} />
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-text-faint font-heading">
            AI · Match Suggestions
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            {pendingCount} Suggested Pairings
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Ranked by likelihood of a great match. Accept, deny, or find more.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="rounded-full bg-brand-navy px-5 py-2.5 text-center text-primary-foreground">
          <p className="text-xl font-bold leading-none font-heading">
            {pendingCount}
          </p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-primary-foreground">
            Pending
          </p>
        </div>
        <div className="rounded-full bg-brand-teal px-5 py-2.5 text-center text-brand-navy">
          <p className="text-xl font-bold leading-none">{acceptedCount}</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em]">
            Created
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-navy text-primary-foreground transition-opacity hover:opacity-85"
            aria-label="Close suggestions"
          >
            <X size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Suggestion card ──────────────────────────────────────────────────────────

const LENS_LABELS: Record<AISuggestion["triggeringLens"], string> = {
  semantic_expansion: "Semantic expansion",
  direct_intent: "Direct intent",
  indirect_intent: "Indirect intent",
  outcome_acceleration: "Outcome acceleration",
  context: "Context",
};

function SuggestionCard({
  suggestion,
  selected,
  disabled,
  onToggleSelected,
  onAccept,
  onDeny,
}: {
  suggestion: AISuggestion;
  selected: boolean;
  disabled: boolean;
  onToggleSelected: () => void;
  onAccept: () => void;
  onDeny: () => void;
}): React.ReactElement {
  const pct = Math.round(Math.min(100, Math.max(0, suggestion.confidence)));
  return (
    <div
      className={[
        "rounded-lg border bg-surface p-4 shadow-sm transition-all hover:shadow-md sm:p-5",
        selected ? "border-primary" : "border-border",
      ].join(" ")}
    >
      <div className="grid gap-4 lg:grid-cols-[2rem_minmax(0,1fr)_2.5rem_minmax(0,1fr)_6.5rem] lg:items-start">
        <div className="flex items-center gap-3 lg:block">
          <button
            type="button"
            onClick={onToggleSelected}
            className={[
              "inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-strong bg-surface text-transparent",
            ].join(" ")}
            aria-label={
              selected
                ? "Deselect suggestion from bulk action"
                : "Select suggestion for bulk action"
            }
          >
            <Check size={14} />
          </button>
          {selected && (
            <span className="rounded-full bg-brand-teal px-2.5 py-1 text-xs font-bold text-brand-navy lg:hidden">
              Selected for bulk action
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <AvatarCircle name={suggestion.attendeeAName} tone="sage" />
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-heading">
                {suggestion.attendeeAName}
              </p>
              {suggestion.attendeeAOccupation && (
                <p className="truncate text-xs text-muted-foreground">
                  {suggestion.attendeeAOccupation}
                </p>
              )}
              <span className="mt-1.5 inline-flex rounded-full bg-brand-navy px-2.5 py-1 text-[11px] font-bold text-primary-foreground">
                Giving
              </span>
            </div>
          </div>
        </div>

        <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-surface-3 text-heading lg:flex">
          <ChevronRight size={18} />
        </div>

        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <AvatarCircle name={suggestion.attendeeBName} tone="clay" />
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-heading">
                {suggestion.attendeeBName}
              </p>
              {suggestion.attendeeBOccupation && (
                <p className="truncate text-xs text-muted-foreground">
                  {suggestion.attendeeBOccupation}
                </p>
              )}
              <span className="mt-1.5 inline-flex rounded-full bg-surface-3 px-2.5 py-1 text-[11px] font-bold text-foreground">
                Receiving
              </span>
            </div>
          </div>
        </div>

        <div className="text-left lg:text-right">
          <p className="text-3xl font-bold leading-none text-heading">
            {pct}
            <span className="text-base text-muted-foreground">%</span>
          </p>
          <MatchLikelihoodBadge percentage={pct} />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-text-faint font-heading">
          What&apos;s being exchanged
        </p>
        <p className="text-sm leading-relaxed text-text-dim">
          {suggestion.oneLineExplanation ||
            suggestion.reasoning ||
            suggestion.attendeeAGive}
        </p>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
          {LENS_LABELS[suggestion.triggeringLens]}
        </p>
        {suggestion.addedToReachMinimum ? (
          <p className="inline-flex rounded-full border border-warning-bd bg-warning-bg px-2.5 py-1 text-[11px] font-bold text-foreground">
            {matchingBalance.addedToReach}
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {selected && (
          <span className="inline-flex h-8 items-center justify-center rounded-full bg-brand-teal px-2.5 text-xs font-bold text-brand-navy">
            Selected
          </span>
        )}
        <button
          type="button"
          onClick={onAccept}
          disabled={disabled}
          className="inline-flex h-8 items-center justify-center rounded-sm bg-primary px-3 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={onDeny}
          disabled={disabled}
          className="inline-flex h-8 items-center justify-center rounded-sm px-3 text-xs font-bold text-foreground transition-colors hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {matchRows.skip}
        </button>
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
      ? "bg-success-bg text-success-fg border-success-bd"
      : percentage >= 60
        ? "bg-warning-bg text-warning-fg border-warning-bd"
        : "bg-info-bg text-info-fg border-info-bd";
  return (
    <span
      className={[
        "mt-2 inline-flex whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11px] font-bold",
        tone,
      ].join(" ")}
      title={`Helpfulness score: ${percentage}%`}
    >
      {percentage >= 90
        ? "Ideal match"
        : percentage >= 75
          ? "Strong match"
          : "Review match"}
    </span>
  );
}

function AvatarCircle({
  name,
  tone,
}: {
  name: string;
  tone: "sage" | "clay" | "stone";
}): React.ReactElement {
  // Role colours from CLAUDE.md: dream maker teal, dream catcher purple.
  const tones = {
    sage: "bg-[var(--role-maker-fg)]",
    clay: "bg-[var(--role-catcher-fg)]",
    stone: "bg-[var(--text-faint)]",
  };
  return (
    <div
      className={[
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm ring-2 ring-surface",
        tones[tone],
      ].join(" ")}
    >
      {initials(name)}
    </div>
  );
}

// ─── Tab 2: Past Matches ──────────────────────────────────────────────────────

type PastStatus = "pending" | "completed" | "declined";

interface PastRow {
  id: string;
  giverName: string;
  giverPhotoUrl: string | null;
  receiverName: string;
  receiverPhotoUrl: string | null;
  createdAt: string;
  activityAt: string;
  status: PastStatus;
  reason: string;
  canRenotify: boolean;
  notifyCount: number;
}

function toPastRow(
  match: Match,
  attendeeMap: Map<string, Pick<Attendee, "name" | "photoUrl">>,
  notifyCount: number,
): PastRow | null {
  if (!match.attendeeAId || !match.attendeeBId) return null;
  if (match.status === "deleted") return null;

  const giverId =
    match.direction === "a_gives_b" ? match.attendeeAId : match.attendeeBId;
  const receiverId =
    match.direction === "a_gives_b" ? match.attendeeBId : match.attendeeAId;

  const giver = attendeeMap.get(giverId);
  const receiver = attendeeMap.get(receiverId);
  const giverName = giver?.name ?? "Unknown";
  const receiverName = receiver?.name ?? "Unknown";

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
    giverPhotoUrl: giver?.photoUrl ?? null,
    receiverName,
    receiverPhotoUrl: receiver?.photoUrl ?? null,
    createdAt: match.createdAt,
    activityAt:
      match.unlockedAt ??
      match.respondedAt ??
      match.notifiedAt ??
      match.createdAt,
    status,
    reason:
      match.whySentence ??
      match.draftText ??
      "Match created from attendee Dreams and Gives.",
    canRenotify: match.status === "pending" || match.status === "notified",
    notifyCount,
  };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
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
      classes: "bg-warning-bg text-warning-fg border-warning-bd",
    },
    completed: {
      label: "Completed",
      classes: "bg-success-bg text-success-fg border-success-bd",
    },
    declined: {
      label: "Declined",
      classes: "bg-danger-bg text-danger-fg border-danger-bd",
    },
  };
  const cfg = map[status];
  return (
    <span
      className={[
        "inline-flex items-center justify-center rounded-full border px-3 py-1.5 text-xs font-bold",
        cfg.classes,
      ].join(" ")}
    >
      {cfg.label}
    </span>
  );
}

type MatchSection = "active" | "archived";
type StatusFilter = "all" | PastStatus;
type MessageFilter = "any" | "messaged" | "not_messaged";
type TimeFilter = "all" | "7d" | "30d";

/** One side of a pair, inline: small avatar, name and role. */
function PairPerson({
  name,
  photoUrl,
  tone,
}: {
  name: string;
  photoUrl: string | null;
  tone: "sage" | "clay";
}): React.ReactElement {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {photoUrl ? (
        <Avatar photoUrl={photoUrl} name={name} size="sm" className="h-7 w-7" />
      ) : (
        <span
          aria-hidden="true"
          className={[
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white",
            tone === "sage"
              ? "bg-[var(--role-maker-fg)]"
              : "bg-[var(--role-catcher-fg)]",
          ].join(" ")}
        >
          {initials(name)}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold text-heading">
          {name}
        </span>
        <span
          className={`block text-[11px] ${tone === "sage" ? "text-role-maker-fg" : "text-role-catcher-fg"}`}
        >
          {tone === "sage" ? roleLabel("maker") : roleLabel("catcher")}
        </span>
      </span>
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
  attendees: {
    attendee: Pick<Attendee, "id" | "name" | "photoUrl">;
  }[];
  emailStatuses: Record<string, { notifyCount: number }>;
}): React.ReactElement {
  const [search, setSearch] = useState("");
  const [section, setSection] = useState<MatchSection>("active");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [messageFilter, setMessageFilter] = useState<MessageFilter>("any");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  // Badge on the Filter button: how many groups are off their default.
  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (messageFilter !== "any" ? 1 : 0) +
    (timeFilter !== "all" ? 1 : 0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [renotifyingId, setRenotifyingId] = useState<string | null>(null);
  const [detailMatchId, setDetailMatchId] = useState<string | null>(null);
  const notify = useNotifyAdminMatch(eventId);

  const attendeeMap = useMemo(() => {
    const map = new Map<string, Pick<Attendee, "name" | "photoUrl">>();
    for (const a of attendees) {
      map.set(a.attendee.id, {
        name: a.attendee.name,
        photoUrl: a.attendee.photoUrl,
      });
    }
    return map;
  }, [attendees]);

  const rows = useMemo(() => {
    const mapped = matches
      .map((m) =>
        toPastRow(m, attendeeMap, emailStatuses[m.id]?.notifyCount ?? 0),
      )
      .filter((r): r is PastRow => r !== null)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    const now = Date.now();
    const q = search.toLowerCase().trim();
    return mapped.filter((row) => {
      if (section === "active" && row.status === "declined") return false;
      if (section === "archived" && row.status !== "declined") return false;
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (messageFilter === "messaged" && row.notifyCount === 0) return false;
      if (messageFilter === "not_messaged" && row.notifyCount > 0) return false;
      if (timeFilter !== "all") {
        const days = timeFilter === "7d" ? 7 : 30;
        const cutoff = now - days * 24 * 60 * 60 * 1000;
        if (new Date(row.createdAt).getTime() < cutoff) return false;
      }
      if (!q) return true;
      return (
        row.giverName.toLowerCase().includes(q) ||
        row.receiverName.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        row.reason.toLowerCase().includes(q)
      );
    });
  }, [
    matches,
    attendeeMap,
    search,
    section,
    statusFilter,
    messageFilter,
    timeFilter,
    emailStatuses,
  ]);

  const allRows = useMemo(
    () =>
      matches
        .map((m) =>
          toPastRow(m, attendeeMap, emailStatuses[m.id]?.notifyCount ?? 0),
        )
        .filter((r): r is PastRow => r !== null),
    [matches, attendeeMap, emailStatuses],
  );
  const activeCount = allRows.filter((row) => row.status !== "declined").length;
  const archivedCount = allRows.filter(
    (row) => row.status === "declined",
  ).length;
  const selectedCount = rows.filter((row) => selectedIds.has(row.id)).length;

  function toggleAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current);
      const allSelected = rows.every((row) => next.has(row.id));
      for (const row of rows) {
        if (allSelected) next.delete(row.id);
        else next.add(row.id);
      }
      return next;
    });
  }

  function toggleRow(rowId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }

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
    // Not overflow-hidden: the Filter popover has to open past the card when
    // there are few rows. The table wrapper below rounds its own corners.
    <div className="rounded-lg border border-border bg-surface shadow-sm">
      <div className="border-b border-border px-4 pt-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setSection("active")}
            className={[
              "border-b-2 pb-3 text-sm font-bold transition-colors",
              section === "active"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            Active Matches
            <span className="ml-2 rounded-full bg-primary px-2 py-1 text-xs text-primary-foreground">
              {activeCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection("archived")}
            className={[
              "border-b-2 pb-3 text-sm font-bold transition-colors",
              section === "archived"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            Archived Matches
            <span className="ml-2 rounded-full bg-surface-3 px-2 py-1 text-xs text-muted-foreground">
              {archivedCount}
            </span>
          </button>
        </div>
      </div>

      <div className="space-y-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="relative max-w-lg">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search matches by name, status, or reason..."
            className="w-full rounded-sm border border-border-strong bg-surface py-2 pl-9 pr-4 text-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/*
          Three filter groups used to occupy two full rows above the table.
          Collapsed into one popover so the table starts higher up the page.
        */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Popover
            width={240}
            trigger={({ open, toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary"
              >
                <SlidersHorizontal size={14} />
                {matchFilters.trigger}
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
          >
            {() => (
              <div className="space-y-3">
                {(
                  [
                    {
                      group: matchFilters.status,
                      value: statusFilter,
                      set: setStatusFilter as (v: string) => void,
                    },
                    {
                      group: matchFilters.messaging,
                      value: messageFilter,
                      set: setMessageFilter as (v: string) => void,
                    },
                    {
                      group: matchFilters.time,
                      value: timeFilter,
                      set: setTimeFilter as (v: string) => void,
                    },
                  ] as const
                ).map(({ group, value, set }) => (
                  <div key={group.label}>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
                      {group.label}
                    </p>
                    <div className="mt-1 space-y-0.5">
                      {group.options.map(([optionValue, label]) => (
                        <button
                          key={optionValue}
                          type="button"
                          onClick={() => set(optionValue)}
                          className={[
                            "block w-full rounded-sm px-2 py-1 text-left text-[13px] transition-colors",
                            value === optionValue
                              ? "bg-primary-tint font-semibold text-primary"
                              : "text-foreground hover:bg-hover",
                          ].join(" ")}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Popover>

          <p className="text-sm text-muted-foreground">
            {rows.length} / {allRows.length} matches
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={toggleAllVisible}
          className="flex h-4 w-4 items-center justify-center rounded border border-border-strong bg-surface text-primary"
          aria-label="Select all visible matches"
        >
          {selectedCount === rows.length && rows.length > 0 ? (
            <Check size={14} />
          ) : null}
        </button>
        <button
          type="button"
          onClick={toggleAllVisible}
          className="text-sm font-bold text-heading"
        >
          Select all
        </button>
        <span className="text-sm text-text-faint">
          Check rows to review together
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm italic text-muted-foreground">
          {search.trim()
            ? "No matches found for your filters."
            : "No matches yet. Use Suggested matches or Manual match to start pairing."}
        </div>
      ) : (
        // One row per pair, as on live.dream.inc: who is matched with whom,
        // what it is for, then status, activity and actions.
        <ul data-tour="matches" className="divide-y divide-border">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-hover sm:px-5 lg:flex-row lg:items-center"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleRow(row.id)}
                  className="mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border-strong bg-surface text-primary"
                  aria-label={`Select ${row.giverName} and ${row.receiverName}`}
                >
                  {selectedIds.has(row.id) ? <Check size={14} /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <PairPerson
                      name={row.giverName}
                      photoUrl={row.giverPhotoUrl}
                      tone="sage"
                    />
                    <span
                      className="text-muted-foreground"
                      role="img"
                      aria-label={matchRows.pair_between}
                    >
                      ↔
                    </span>
                    <PairPerson
                      name={row.receiverName}
                      photoUrl={row.receiverPhotoUrl}
                      tone="clay"
                    />
                  </div>
                  <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
                    <span className="text-foreground">
                      {matchRows.for_label}
                    </span>{" "}
                    {row.reason}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pl-7 lg:flex-nowrap lg:pl-0">
                <PastStatusBadge status={row.status} />
                {/*
                  Two labelled values, not one date printed twice. The old
                  cell rendered the relative and absolute form of the same
                  timestamp, which read as "Aug 25, 2026Aug 25, 2026".
                */}
                <div className="flex min-w-[8.5rem] flex-col gap-0.5">
                  <span className="text-xs leading-tight text-muted-foreground">
                    {fill(matchRows.created, {
                      date: formatDate(row.createdAt),
                    })}
                  </span>
                  {row.activityAt === row.createdAt ? (
                    <span className="text-xs leading-tight text-text-faint">
                      {matchRows.no_activity}
                    </span>
                  ) : (
                    <span className="text-xs leading-tight text-muted-foreground">
                      {fill(matchRows.last_activity, {
                        date: formatDate(row.activityAt),
                      })}
                    </span>
                  )}
                  {row.notifyCount > 0 && (
                    <span className="mt-0.5 inline-flex w-fit rounded-full bg-primary-tint px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      {fill(
                        row.notifyCount === 1
                          ? matchRows.email_one
                          : matchRows.email_many,
                        { n: row.notifyCount },
                      )}
                    </span>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
                  {row.canRenotify ? (
                    <button
                      type="button"
                      onClick={() => handleRenotify(row.id)}
                      disabled={renotifyingId === row.id}
                      className="inline-flex h-8 items-center justify-center rounded-full px-2 text-xs font-bold text-foreground transition-colors hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send size={12} className="mr-1" />
                      {renotifyingId === row.id ? "Sending" : "Send"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDetailMatchId(row.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-3 hover:text-primary"
                    title="View match details"
                    aria-label="View match details"
                  >
                    <Eye size={15} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <MatchDetailModal
        isOpen={detailMatchId !== null}
        onClose={() => setDetailMatchId(null)}
        eventId={eventId}
        matchId={detailMatchId}
      />
    </div>
  );
}
