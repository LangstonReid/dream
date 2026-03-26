"use client";

import { Sparkles, Heart, Loader2 } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { Badge } from "@/components/atoms/badge";
import { StepIndicator } from "./step-indicator";
import type { DreamEntry } from "./step-dreams";
import type { GiveEntry } from "./step-gives";

interface StepReviewProps {
  dreams: DreamEntry[];
  gives: GiveEntry[];
  suggestedDreamTags: string[][];
  suggestedGiveTags: string[][];
  onToggleDreamTag: (dreamIndex: number, tag: string) => void;
  onToggleGiveTag: (giveIndex: number, tag: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  submitError: string | null;
  isLoadingTags: boolean;
}

function ItemCard({
  label,
  item,
  suggestedTags,
  onToggleTag,
  isLoadingTags,
}: {
  label: "Dream" | "Give";
  item: DreamEntry | GiveEntry;
  suggestedTags: string[];
  onToggleTag: (tag: string) => void;
  isLoadingTags: boolean;
}) {
  const unselectedSuggestions = suggestedTags.filter((t) => !item.tags.includes(t));

  return (
    <div className="bg-white border border-border rounded-xl p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm text-foreground leading-snug flex-1">{item.description}</p>
        <Badge variant={label === "Dream" ? "primary" : "success"} className="text-[10px] shrink-0">
          {item.category}
        </Badge>
      </div>

      {/* Current tags */}
      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {item.tags.map((t) => (
            <span
              key={t}
              className="text-[11px] bg-primary/15 text-primary border border-primary/20 px-2 py-0.5 rounded-full"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {/* Tag area: skeleton while loading, real buttons once ready */}
      <div className="mt-2">
        {isLoadingTags ? (
          <div className="flex flex-wrap gap-1.5">
            {[48, 36, 56].map((w) => (
              <span
                key={w}
                style={{ width: w }}
                className="h-5 bg-black/[0.06] rounded-full animate-pulse inline-block"
              />
            ))}
          </div>
        ) : unselectedSuggestions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {unselectedSuggestions.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleTag(tag)}
                className="text-[11px] border border-dashed border-black/20 text-muted-foreground px-2 py-0.5 rounded-full hover:border-primary/40 hover:text-primary transition-colors"
              >
                + {tag}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function StepReview({
  dreams,
  gives,
  suggestedDreamTags,
  suggestedGiveTags,
  onToggleDreamTag,
  onToggleGiveTag,
  onSubmit,
  onBack,
  isSubmitting,
  submitError,
  isLoadingTags,
}: StepReviewProps) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg w-full">
        <StepIndicator currentStep={4} />

        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-1">Review & Submit</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Take a look at what you've added. You can include tags on each entry to help describe it further.
        </p>

        {/* Dreams */}
        <div className="mb-6">
          <div className="flex items-center gap-1.5 mb-3">
            <Sparkles size={15} className="text-primary" />
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Dreams
            </p>
          </div>
          <div className="space-y-3">
            {dreams.map((d, i) => (
              <ItemCard
                key={i}
                label="Dream"
                item={d}
                suggestedTags={suggestedDreamTags[i] ?? []}
                onToggleTag={(tag) => onToggleDreamTag(i, tag)}
                isLoadingTags={isLoadingTags}
              />
            ))}
          </div>
        </div>

        {/* Gives */}
        <div className="mb-8">
          <div className="flex items-center gap-1.5 mb-3">
            <Heart size={15} className="text-primary" />
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Gives
            </p>
          </div>
          <div className="space-y-3">
            {gives.map((g, i) => (
              <ItemCard
                key={i}
                label="Give"
                item={g}
                suggestedTags={suggestedGiveTags[i] ?? []}
                onToggleTag={(tag) => onToggleGiveTag(i, tag)}
                isLoadingTags={isLoadingTags}
              />
            ))}
          </div>
        </div>

        {submitError && (
          <div className="mb-4 bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3 text-sm text-destructive">
            {submitError}
          </div>
        )}

        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} disabled={isSubmitting} className="flex-1">
            ← Back
          </Button>
          <Button
            variant="primary"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="flex-1 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
