"use client";

import { Check, X, AlertCircle } from "lucide-react";
import { Button } from "@/components/atoms/button/button";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AISuggestionsPanelProps {
  eventId: string;
  suggestions: AISuggestion[];
  error: string | null;
  emptyMessage: string | null;
  processingIds: Set<string>;
  onAccept: (s: AISuggestion) => void;
  onDeny: (s: AISuggestion) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AISuggestionsPanel({
  suggestions,
  error,
  emptyMessage,
  processingIds,
  onAccept,
  onDeny,
}: AISuggestionsPanelProps): React.ReactElement | null {
  if (!error && !emptyMessage && suggestions.length === 0) return null;

  return (
    <div className="space-y-3 mb-8 pb-6 border-b border-border">
      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-danger-bg border border-danger-bd text-danger-fg text-sm">
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {/* Empty state */}
      {emptyMessage && !error && (
        <p className="text-sm text-muted-foreground italic px-1">
          {emptyMessage}
        </p>
      )}

      {/* Cards */}
      {suggestions.length > 0 && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
            Suggested matches
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {suggestions.map((s) => {
              const pairKey = `${s.attendeeAId}:${s.attendeeBId}`;
              const isProcessing = processingIds.has(pairKey);

              return (
                <div
                  key={pairKey}
                  className="bg-surface border border-border rounded-xl p-5 space-y-3 hover:border-primary/30 hover:shadow-sm transition-all"
                >
                  {/* Confidence badge */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Match suggestion
                    </span>
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                      {s.confidence}% match
                    </span>
                  </div>

                  {/* Giver */}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Giver
                    </p>
                    <p className="font-semibold text-foreground text-sm">
                      {s.attendeeAName}
                    </p>
                    {s.attendeeAOccupation && (
                      <p className="text-xs text-muted-foreground">
                        {s.attendeeAOccupation}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-success-bg text-success-fg border border-success-bd">
                        {s.attendeeAGive.length > 50
                          ? s.attendeeAGive.slice(0, 50) + "…"
                          : s.attendeeAGive}
                      </span>
                    </div>
                  </div>

                  {/* Receiver */}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Receiver
                    </p>
                    <p className="font-semibold text-foreground text-sm">
                      {s.attendeeBName}
                    </p>
                    {s.attendeeBOccupation && (
                      <p className="text-xs text-muted-foreground">
                        {s.attendeeBOccupation}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-info-bg text-info-fg border border-info-bd">
                        {s.attendeeBDream.length > 50
                          ? s.attendeeBDream.slice(0, 50) + "…"
                          : s.attendeeBDream}
                      </span>
                    </div>
                  </div>

                  {/* AI Reasoning */}
                  {s.reasoning && (
                    <p className="text-xs text-muted-foreground italic border-t border-border pt-2">
                      {s.reasoning}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onAccept(s)}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 flex-1"
                    >
                      <Check size={13} />
                      Accept
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onDeny(s)}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 flex-1"
                    >
                      <X size={13} />
                      Deny
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
