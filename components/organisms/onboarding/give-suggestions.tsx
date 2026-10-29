"use client";

/**
 * Candidate gives, shown above the chip grid on Give 1.
 *
 * Each one is a real template with its proof already filled from the
 * inventory. Use it opens it for editing; Not this one dismisses it. The
 * manual chip grid sits underneath, always.
 */

import { track } from "@/lib/onboarding/analytics";
import { chipForCategory } from "@/lib/onboarding/chip-tree";
import type { GiveSuggestion } from "@/lib/onboarding/suggest-gives";

export function GiveSuggestions({
  suggestions,
  eventId,
  onUse,
  onDismiss,
}: {
  suggestions: GiveSuggestion[];
  eventId: string;
  onUse: (suggestion: GiveSuggestion) => void;
  onDismiss: (index: number) => void;
}) {
  if (suggestions.length === 0) return null;

  return (
    <div className="mb-5 flex flex-col gap-3 rounded-lg border border-accent-bd bg-accent-bg p-4">
      <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
        You could offer
      </p>

      {suggestions.map((s, index) => {
        const chip = chipForCategory("give", s.category);
        return (
          <div
            key={`${s.category}-${s.because}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-surface px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-foreground">
                {chip?.label ?? s.category}
              </p>
              <p className="text-[13px] text-text-dim">{s.because}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => {
                  track("onboarding.give_suggestion", eventId, {
                    source: s.source,
                    accepted: true,
                  });
                  onUse(s);
                }}
                className="rounded-pill bg-primary px-4 py-1.5 text-[13px] font-bold text-primary-foreground transition hover:opacity-90"
              >
                Use it
              </button>
              <button
                type="button"
                onClick={() => {
                  track("onboarding.give_suggestion", eventId, {
                    source: s.source,
                    accepted: false,
                  });
                  onDismiss(index);
                }}
                className="rounded-pill border border-border px-4 py-1.5 text-[13px] text-text-dim transition hover:border-primary hover:text-foreground"
              >
                Not this one
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
