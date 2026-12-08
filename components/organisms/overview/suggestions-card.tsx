"use client";

/**
 * Zone A: the decisions waiting for the organizer.
 *
 * This is the first thing on the Overview because it is the only thing on the
 * page that needs a person. Everything else is a number they can read later.
 *
 * Accept and skip are optimistic: the row leaves immediately and an Undo
 * toast holds the real work for eight seconds. Leaving the page inside that
 * window commits the pending work instead of dropping it.
 */

import { ArrowLeftRight, RefreshCw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { Tooltip } from "@/components/atoms/tooltip";
import { fill } from "@/lib/copy/account";
import { bulkAccept } from "@/lib/copy/matches";
import { useBulkAcceptJob } from "@/lib/hooks/use-bulk-accept-job";
import { useMatchingRun } from "@/lib/hooks/use-matching-run";
import { trackOrg } from "@/lib/organizer/analytics";
import {
  roleDotClass,
  roleLabel,
  scoreTier,
  TIER_META,
} from "@/lib/organizer/vocabulary";

/** How long a skip or accept can be undone before it is committed. */
const UNDO_MS = 8000;

function summarize(text: string, limit = 60): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  // Never cut mid-word: back off to the last space inside the budget.
  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 30 ? lastSpace : limit).trimEnd()}...`;
}

function lensLabel(lens: string): string {
  if (lens === "direct_intent") return "Direct + intent";
  if (lens === "indirect_intent") return "Indirect";
  if (lens === "semantic_expansion") return "Related";
  return "Signal";
}

function ScorePill({ score }: { score: number }): React.ReactElement {
  const tier = scoreTier(score);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold ${TIER_META[tier].pillClass}`}
    >
      {Math.round(score)}%
    </span>
  );
}

function PersonCell({
  name,
  text,
  side,
}: {
  name: string;
  text: string;
  side: "maker" | "catcher";
}): React.ReactElement {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Avatar
        name={name}
        email=""
        photoUrl={null}
        size="sm"
        className="mt-0.5 shrink-0"
      />
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-foreground">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${roleDotClass(side)}`}
          />
          {name}
          <span className="sr-only"> is the {roleLabel(side)}</span>
        </p>
        <Tooltip label={text} className="block min-w-0 max-w-full">
          <span className="block truncate text-[12px] leading-snug text-muted-foreground">
            {summarize(text)}
          </span>
        </Tooltip>
      </div>
    </div>
  );
}

export function SuggestionsCard({
  suggestions,
  loading,
  onAccept,
  onSkip,
  onRefresh,
  eventId,
}: {
  suggestions: AISuggestion[];
  loading: boolean;
  /** Resolves when the match really exists. Rejecting puts the row back. */
  onAccept: (suggestion: AISuggestion) => Promise<void>;
  onSkip: (suggestion: AISuggestion) => Promise<void>;
  onRefresh: () => Promise<void>;
  eventId: string;
}): React.ReactElement {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<AISuggestion[]>([]);
  const [showSkipped, setShowSkipped] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [acceptAllOpen, setAcceptAllOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  useMatchingRun(eventId, { onFinished: () => void onRefresh() });
  const bulk = useBulkAcceptJob(eventId, {
    onFinished: () => void onRefresh(),
  });
  /** Work waiting out its undo window, by suggestion id. */
  const pending = useRef(
    new Map<
      string,
      { timer: ReturnType<typeof setTimeout>; run: () => void }
    >(),
  );

  // Leaving the page inside the undo window commits what is waiting rather
  // than silently losing the organizer's decision.
  useEffect(() => {
    const waiting = pending.current;
    return () => {
      for (const { timer, run } of waiting.values()) {
        clearTimeout(timer);
        run();
      }
      waiting.clear();
    };
  }, []);

  const visible = useMemo(
    () => suggestions.filter((s) => !hidden.has(s.id)),
    [suggestions, hidden],
  );
  const shown = expanded ? visible.slice(0, 10) : visible.slice(0, 5);

  const hide = useCallback((id: string) => {
    setHidden((current) => new Set(current).add(id));
  }, []);

  const restore = useCallback((id: string) => {
    setHidden((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  /** Shared shape for accept and skip: hide now, commit after the undo window. */
  const optimistic = useCallback(
    (
      suggestion: AISuggestion,
      {
        message,
        commit,
        onUndo,
        action,
      }: {
        message: string;
        commit: () => Promise<void>;
        onUndo?: () => void;
        action: "accept" | "skip";
      },
    ) => {
      hide(suggestion.id);
      let undone = false;

      const run = () => {
        pending.current.delete(suggestion.id);
        void commit().catch(() => {
          restore(suggestion.id);
          toast.error("That did not save. The suggestion is back in the list.");
        });
      };
      pending.current.set(suggestion.id, {
        timer: setTimeout(run, UNDO_MS),
        run,
      });

      toast.success(message, {
        duration: UNDO_MS,
        action: {
          label: "Undo",
          onClick: () => {
            if (undone) return;
            undone = true;
            const waiting = pending.current.get(suggestion.id);
            if (waiting) clearTimeout(waiting.timer);
            pending.current.delete(suggestion.id);
            restore(suggestion.id);
            onUndo?.();
            trackOrg("org.suggestion_undo", {
              event_id: eventId,
              suggestion_id: suggestion.id,
              action,
            });
          },
        },
      });
    },
    [eventId, hide, restore],
  );

  const accept = useCallback(
    (suggestion: AISuggestion, via: "row" | "keyboard") => {
      trackOrg("org.suggestion_accepted", {
        event_id: eventId,
        suggestion_id: suggestion.id,
        score: suggestion.helpfulnessScore,
        tier: scoreTier(suggestion.helpfulnessScore),
        via,
      });
      optimistic(suggestion, {
        message: "Match created.",
        commit: () => onAccept(suggestion),
        action: "accept",
      });
    },
    [eventId, onAccept, optimistic],
  );

  const skip = useCallback(
    (suggestion: AISuggestion, via: "row" | "keyboard") => {
      trackOrg("org.suggestion_skipped", {
        event_id: eventId,
        suggestion_id: suggestion.id,
        score: suggestion.helpfulnessScore,
        via,
      });
      setSkipped((current) => [...current, suggestion]);
      optimistic(suggestion, {
        message: "Suggestion skipped.",
        commit: () => onSkip(suggestion),
        onUndo: () =>
          setSkipped((current) =>
            current.filter((s) => s.id !== suggestion.id),
          ),
        action: "skip",
      });
    },
    [eventId, onSkip, optimistic],
  );

  /** Hands the whole list to the server as a background job. */
  async function acceptAll() {
    setBusy(true);
    const batch = [...visible];
    try {
      await bulk.start(batch.map((suggestion) => suggestion.id));
      for (const suggestion of batch) {
        trackOrg("org.suggestion_accepted", {
          event_id: eventId,
          suggestion_id: suggestion.id,
          score: suggestion.helpfulnessScore,
          tier: scoreTier(suggestion.helpfulnessScore),
          via: "accept_all",
        });
      }
      toast.success(fill(bulkAccept.started, { n: batch.length }));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : bulkAccept.startFailed,
      );
    } finally {
      setBusy(false);
      setAcceptAllOpen(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-col rounded-lg border border-border bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-heading">
            <Sparkles size={16} className="text-primary" />
            Match suggestions
            <span className="rounded-full bg-primary-tint px-2 py-0.5 text-xs font-bold text-primary">
              {visible.length}
            </span>
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Accept to connect both attendees, skip to hide.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {skipped.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSkipped((v) => !v)}
              className="text-[12px] font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
            >
              {showSkipped
                ? "Hide skipped"
                : `Show skipped (${skipped.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              className={refreshing ? "motion-safe:animate-spin" : ""}
            />
            Refresh
          </button>
          <Button
            variant="primary"
            size="sm"
            disabled={visible.length === 0 || bulk.active}
            onClick={() => setAcceptAllOpen(true)}
          >
            Accept all ({visible.length})
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1">
        {loading || refreshing ? (
          <ul className="divide-y divide-border">
            {[0, 1, 2, 3, 4].map((row) => (
              <li key={row} className="flex h-11 items-center gap-3 px-5">
                <span className="h-6 w-6 shrink-0 rounded-full bg-surface-3 motion-safe:animate-pulse" />
                <span className="h-3 flex-1 rounded bg-surface-3 motion-safe:animate-pulse" />
                <span className="h-3 w-16 rounded bg-surface-3 motion-safe:animate-pulse" />
              </li>
            ))}
          </ul>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <p className="max-w-sm text-[13px] leading-relaxed text-muted-foreground">
              No suggestions right now. Suggestions appear as attendees add
              dreams and gives.
            </p>
            <Button variant="outline" size="sm" onClick={refresh}>
              Refresh
            </Button>
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse max-md:block">
            <colgroup className="max-md:hidden">
              <col style={{ width: "34%" }} />
              <col style={{ width: "4%" }} />
              <col style={{ width: "34%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "19%" }} />
            </colgroup>
            <thead className="sr-only">
              <tr>
                <th>Dream</th>
                <th>Direction</th>
                <th>Give</th>
                <th>Match</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border max-md:block">
              {shown.map((suggestion) => (
                <tr
                  key={suggestion.id}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      accept(suggestion, "keyboard");
                    }
                    if (e.key === "Backspace" || e.key === "Delete") {
                      e.preventDefault();
                      skip(suggestion, "keyboard");
                    }
                  }}
                  className="group transition-colors hover:bg-hover focus:bg-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset max-md:flex max-md:flex-col max-md:gap-2 max-md:px-4 max-md:py-3"
                >
                  <td className="px-5 py-2 max-md:p-0">
                    <PersonCell
                      name={suggestion.attendeeBName}
                      text={suggestion.attendeeBDream}
                      side="catcher"
                    />
                  </td>
                  <td className="px-0 text-center max-md:hidden">
                    <ArrowLeftRight
                      size={14}
                      className="mx-auto text-text-faint"
                      aria-label="matched with"
                    />
                  </td>
                  <td className="px-2 py-2 max-md:p-0">
                    <PersonCell
                      name={suggestion.attendeeAName}
                      text={suggestion.attendeeAGive}
                      side="maker"
                    />
                  </td>
                  <td className="px-2 py-2 text-center max-md:p-0 max-md:text-left">
                    <Tooltip
                      label={
                        <>
                          <span className="block font-bold">
                            {lensLabel(suggestion.triggeringLens)}
                          </span>
                          {suggestion.oneLineExplanation}
                        </>
                      }
                    >
                      <ScorePill score={suggestion.helpfulnessScore} />
                    </Tooltip>
                  </td>
                  <td className="px-5 py-2 max-md:p-0">
                    <div className="flex items-center justify-end gap-1.5 max-md:justify-start">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => accept(suggestion, "row")}
                        className="px-2.5 py-1 text-[12px]"
                      >
                        Accept
                      </Button>
                      <button
                        type="button"
                        onClick={() => skip(suggestion, "row")}
                        className="rounded-sm px-2.5 py-1 text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
                      >
                        Skip
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!expanded && visible.length > 5 && (
                <tr className="max-md:block">
                  <td
                    colSpan={5}
                    className="px-5 py-2 max-md:block max-md:px-4"
                  >
                    <button
                      type="button"
                      onClick={() => setExpanded(true)}
                      className="text-[12px] font-semibold text-primary underline underline-offset-4"
                    >
                      Show {visible.length - 5} more
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {showSkipped && skipped.length > 0 && (
          <div className="border-t border-border bg-surface-2 px-5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
              Skipped
            </p>
            <ul className="mt-2 space-y-1.5">
              {skipped.map((suggestion) => (
                <li
                  key={suggestion.id}
                  className="flex items-center justify-between gap-3 text-[12px]"
                >
                  <span className="truncate text-muted-foreground">
                    {suggestion.attendeeBName} and {suggestion.attendeeAName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      restore(suggestion.id);
                      setSkipped((current) =>
                        current.filter((s) => s.id !== suggestion.id),
                      );
                    }}
                    className="shrink-0 font-semibold text-primary underline underline-offset-4"
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Modal
        isOpen={acceptAllOpen}
        onClose={() => setAcceptAllOpen(false)}
        title="Accept all suggestions"
      >
        <div className="px-6 py-5">
          <p className="text-[14px] text-foreground">
            Create {visible.length} {visible.length === 1 ? "match" : "matches"}
            ?
          </p>
          <ul className="mt-4 max-h-52 space-y-1.5 overflow-y-auto text-[13px] text-muted-foreground">
            {visible.map((suggestion) => (
              <li key={suggestion.id}>
                {suggestion.attendeeBName} and {suggestion.attendeeAName}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAcceptAllOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busy || bulk.active}
              onClick={() => void acceptAll()}
            >
              {busy ? "Creating..." : "Accept all"}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
