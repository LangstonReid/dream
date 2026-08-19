"use client";

import { Heart, Loader2, Pencil, Sparkles, X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button/button";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { StepIndicator } from "./step-indicator";
import type { DreamEntry } from "./step-dreams";
import type { GiveEntry } from "./step-gives";

interface StepReviewProps {
  dreams: DreamEntry[];
  gives: GiveEntry[];
  suggestedDreamTags: string[][];
  suggestedGiveTags: string[][];
  polishedDreams: string[];
  polishedGives: string[];
  isLoadingTags: boolean;
  isLoadingPolish: boolean;
  currentStep: number;
  totalSteps: number;
  onToggleDreamTag: (dreamIndex: number, tag: string) => void;
  onToggleGiveTag: (giveIndex: number, tag: string) => void;
  onUpdateDream: (index: number, updated: DreamEntry) => void;
  onUpdateGive: (index: number, updated: GiveEntry) => void;
  onAcceptPolishedDream: (index: number) => void;
  onAcceptPolishedGive: (index: number) => void;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting: boolean;
  submitError: string | null;
}

// ─── Inline item card ────────────────────────────────────────────────────────

interface ItemCardProps {
  label: "Dream" | "Give";
  item: DreamEntry | GiveEntry;
  index: number;
  suggestedTags: string[];
  polished: string;
  isLoadingTags: boolean;
  isLoadingPolish: boolean;
  onToggleTag: (tag: string) => void;
  onUpdate: (updated: DreamEntry | GiveEntry) => void;
  onAcceptPolished: () => void;
}

function ItemCard({
  label,
  item,
  suggestedTags,
  polished,
  isLoadingTags,
  isLoadingPolish,
  onToggleTag,
  onUpdate,
  onAcceptPolished,
}: ItemCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftDesc, setDraftDesc] = useState(item.description);
  const [draftCategory, setDraftCategory] = useState(item.category);

  const unselectedTags = suggestedTags.filter((t) => !item.tags.includes(t));
  const hasPolishSuggestion =
    !isLoadingPolish && polished && polished !== item.description;

  function saveEdit() {
    if (!draftDesc.trim() || !draftCategory) return;
    onUpdate({
      ...item,
      description: draftDesc.trim(),
      category: draftCategory,
    });
    setEditing(false);
  }

  function cancelEdit() {
    setDraftDesc(item.description);
    setDraftCategory(item.category);
    setEditing(false);
  }

  return (
    <div className="bg-surface border border-border rounded-xl p-4">
      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            rows={2}
            autoFocus
            className="w-full px-3 py-2 text-sm bg-surface-2 border border-primary/30 rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={draftCategory}
              onChange={(e) => setDraftCategory(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Category…</option>
              {DREAM_GIVE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelEdit}
              >
                <X size={13} />
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={saveEdit}
                disabled={!draftDesc.trim() || !draftCategory}
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2 mb-2">
            <p className="text-sm text-foreground leading-snug flex-1">
              {item.description}
            </p>
            <div className="flex items-center gap-1 shrink-0">
              <Badge
                variant={label === "Dream" ? "primary" : "success"}
                className="text-[10px]"
              >
                {item.category}
              </Badge>
              <button
                type="button"
                onClick={() => {
                  setDraftDesc(item.description);
                  setDraftCategory(item.category);
                  setEditing(true);
                }}
                className="p-1 text-muted-foreground hover:text-foreground transition-colors rounded"
                aria-label="Edit"
              >
                <Pencil size={13} />
              </button>
            </div>
          </div>

          {/* AI polish suggestion */}
          {isLoadingPolish ? (
            <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground/60">
              <Loader2 size={11} className="animate-spin" />
              Reviewing…
            </div>
          ) : hasPolishSuggestion ? (
            <div className="mb-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 space-y-1.5">
              <p className="text-[11px] font-semibold text-primary">
                We rephrased this slightly. Keep it or edit it. Your call.
              </p>
              <p className="text-sm text-foreground leading-snug italic">
                &ldquo;{polished}&rdquo;
              </p>
              <div className="flex gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onAcceptPolished}
                  className="text-[11px] font-semibold text-primary hover:text-primary/80 transition-colors"
                >
                  Use this
                </button>
                <span className="text-muted-foreground/40 text-[11px]">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDesc(polished);
                    setDraftCategory(item.category);
                    setEditing(true);
                  }}
                  className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Edit it
                </button>
              </div>
            </div>
          ) : null}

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

          {/* Tag suggestions */}
          {isLoadingTags ? (
            <div className="flex flex-wrap gap-1.5">
              {[48, 36, 56].map((w) => (
                <span
                  key={w}
                  style={{ width: w }}
                  className="h-5 bg-surface-2 rounded-full animate-pulse inline-block"
                />
              ))}
            </div>
          ) : unselectedTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {unselectedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleTag(tag)}
                  className="text-[11px] border border-dashed border-border-strong text-muted-foreground px-2 py-0.5 rounded-full hover:border-primary/40 hover:text-primary transition-colors"
                >
                  + {tag}
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

// ─── Blurred match card preview ───────────────────────────────────────────────

function BlurredMatchPreview() {
  return (
    <div className="relative rounded-xl border border-border bg-surface p-5 overflow-hidden select-none pointer-events-none">
      <div className="absolute inset-0 bg-surface/60 backdrop-blur-[3px] z-10" />
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3 w-24 bg-surface-3 rounded-full" />
            <div className="h-2.5 w-16 bg-surface-2 rounded-full" />
          </div>
          <div className="h-5 w-14 bg-primary/15 rounded-full" />
        </div>
        <div className="space-y-1.5">
          <div className="h-2.5 w-full bg-surface-2 rounded-full" />
          <div className="h-2.5 w-4/5 bg-surface-2 rounded-full" />
          <div className="h-2.5 w-3/5 bg-surface-2 rounded-full" />
        </div>
        <div className="flex gap-2">
          <div className="h-8 flex-1 bg-primary/10 rounded-lg" />
          <div className="h-8 flex-1 bg-surface-2 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function StepReview({
  dreams,
  gives,
  suggestedDreamTags,
  suggestedGiveTags,
  polishedDreams,
  polishedGives,
  isLoadingTags,
  isLoadingPolish,
  currentStep,
  totalSteps,
  onToggleDreamTag,
  onToggleGiveTag,
  onUpdateDream,
  onUpdateGive,
  onAcceptPolishedDream,
  onAcceptPolishedGive,
  onSubmit,
  onBack,
  isSubmitting,
  submitError,
}: StepReviewProps) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg w-full">
        <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />

        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-1">
          Here&apos;s what we have. Ready?
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          Tap any entry to edit it inline. We&apos;ve noted a few suggestions
          below.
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
                index={i}
                label="Dream"
                item={d}
                suggestedTags={suggestedDreamTags[i] ?? []}
                polished={polishedDreams[i] ?? ""}
                isLoadingTags={isLoadingTags}
                isLoadingPolish={isLoadingPolish}
                onToggleTag={(tag) => onToggleDreamTag(i, tag)}
                onUpdate={(updated) => onUpdateDream(i, updated as DreamEntry)}
                onAcceptPolished={() => onAcceptPolishedDream(i)}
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
                index={i}
                label="Give"
                item={g}
                suggestedTags={suggestedGiveTags[i] ?? []}
                polished={polishedGives[i] ?? ""}
                isLoadingTags={isLoadingTags}
                isLoadingPolish={isLoadingPolish}
                onToggleTag={(tag) => onToggleGiveTag(i, tag)}
                onUpdate={(updated) => onUpdateGive(i, updated as GiveEntry)}
                onAcceptPolished={() => onAcceptPolishedGive(i)}
              />
            ))}
          </div>
        </div>

        {/* Blurred match card preview */}
        <div className="mb-4">
          <p className="text-xs text-muted-foreground/70 text-center mb-3">
            Your matches and introductions are being prepared.
          </p>
          <BlurredMatchPreview />
        </div>

        {submitError && (
          <div className="mb-4 bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3 text-sm text-destructive">
            {submitError}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <Button
            variant="outline"
            onClick={onBack}
            disabled={isSubmitting}
            className="flex-1"
          >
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
                Submitting…
              </>
            ) : (
              "Get my matches →"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
