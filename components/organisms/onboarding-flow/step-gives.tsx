"use client";

import { Heart, Pencil, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button/button";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import type { DbQualityCalibration } from "@/types/database";
import type { AISuggestion } from "./index";
import { fetchPolished, PolishReviewModal } from "./polish-review-modal";
import { SpectrumPrimer } from "./spectrum-primer";
import { StepIndicator } from "./step-indicator";

export interface GiveEntry {
  description: string;
  category: string;
  tags: string[];
}

interface StepGivesProps {
  eventId: string;
  token: string;
  eventName: string;
  currentStep: number;
  totalSteps: number;
  gives: GiveEntry[];
  inspirationDreams: { description: string }[];
  isLoadingInspirationDreams: boolean;
  inspirationDreamsError: string | null;
  onAddGive: (give: GiveEntry) => void;
  onRemoveGive: (index: number) => void;
  onUpdateGive: (index: number, give: GiveEntry) => void;
  onNext: () => void;
  onBack: () => void;
  aiSuggestions: AISuggestion[];
  isLoadingSuggestions: boolean;
  suggestionsError: string | null;
  calibration?: DbQualityCalibration | null;
}

export function StepGives({
  eventId,
  token,
  eventName,
  currentStep,
  totalSteps,
  gives,
  inspirationDreams,
  isLoadingInspirationDreams,
  inspirationDreamsError,
  onAddGive,
  onRemoveGive,
  onUpdateGive,
  onNext,
  onBack,
  aiSuggestions,
  isLoadingSuggestions,
  suggestionsError,
  calibration,
}: StepGivesProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [descInput, setDescInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");

  const firstGivePlaceholders = [
    "Warm intros to Series A investors in climate tech",
    "Product design feedback from someone who has shipped to 100K+ users",
    "Access to a distribution network of 50K+ newsletter subscribers",
  ];
  const laterGivePlaceholders = [
    "Executive coaching from a former Fortune 500 COO",
    "Beta testing with a 10K-user developer community",
    "A warm intro to hiring managers at top-tier tech companies",
  ];
  const placeholders =
    gives.length === 0 ? firstGivePlaceholders : laterGivePlaceholders;
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % placeholders.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [placeholders.length]);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDesc, setEditDesc] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDescError, setEditDescError] = useState<string | null>(null);
  const [editCategoryError, setEditCategoryError] = useState<string | null>(
    null,
  );

  const handleStartEdit = (i: number) => {
    setEditingIndex(i);
    setEditDesc(gives[i].description);
    setEditCategory(gives[i].category);
    setEditDescError(null);
    setEditCategoryError(null);
  };

  const handleSaveEdit = () => {
    let valid = true;
    if (!editDesc.trim()) {
      setEditDescError("Description is required.");
      valid = false;
    }
    if (!editCategory) {
      setEditCategoryError("Category is required.");
      valid = false;
    }
    if (!valid) return;
    onUpdateGive(editingIndex!, {
      description: editDesc.trim(),
      category: editCategory,
      tags: [],
    });
    setEditingIndex(null);
  };
  const [descError, setDescError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  const handleUseInspiration = (dream: { description: string }) => {
    setDescInput(dream.description);
    setDescError(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleUseSuggestion = (suggestion: AISuggestion) => {
    setDescInput(suggestion.description);
    setCategoryInput(suggestion.category);
    setDescError(null);
    setCategoryError(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  // Polish confirm modal state (matches step-dreams).
  const [polishOpen, setPolishOpen] = useState(false);
  const [polishLoading, setPolishLoading] = useState(false);
  const [polishOriginal, setPolishOriginal] = useState("");
  const [polishPolished, setPolishPolished] = useState("");
  const [pendingCategory, setPendingCategory] = useState("");

  const commitGive = (description: string) => {
    onAddGive({
      description: description.trim(),
      category: pendingCategory || categoryInput,
      tags: [],
    });
    setDescInput("");
    setCategoryInput("");
    setPendingCategory("");
    setPolishOriginal("");
    setPolishPolished("");
    setPolishOpen(false);
  };

  const handlePolishEdit = () => {
    setDescInput(polishOriginal);
    setCategoryInput(pendingCategory);
    setPolishOpen(false);
    setPolishOriginal("");
    setPolishPolished("");
    setPendingCategory("");
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleAdd = async () => {
    setLimitError(null);
    setDescError(null);
    setCategoryError(null);

    if (gives.length >= 3) {
      setLimitError("You can submit a maximum of 3 Gives.");
      return;
    }
    let valid = true;
    const trimmed = descInput.trim();
    if (!trimmed) {
      setDescError("Please describe your Give before adding it.");
      valid = false;
    }
    if (!categoryInput) {
      setCategoryError("Please select a category for this Give.");
      valid = false;
    }
    if (!valid) return;

    setPendingCategory(categoryInput);
    setPolishLoading(true);
    setPolishOpen(true);
    setPolishOriginal(trimmed);

    const { polished, changed } = await fetchPolished(
      eventId,
      token,
      "give",
      trimmed,
    );
    setPolishPolished(polished);
    setPolishLoading(false);

    if (!changed) {
      commitGive(trimmed);
    }
  };

  const handleNext = () => {
    if (gives.length < 3) {
      return;
    }
    onNext();
  };

  return (
    <div className="min-h-screen bg-background py-10 px-6 lg:max-h-screen lg:overflow-hidden">
      <div className="max-w-6xl mx-auto lg:h-[calc(100vh-5rem)]">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-8 items-start lg:h-full lg:overflow-hidden">
          {/* ── Left panel, What others are looking for ──────────── */}

          {/* ── Center column ─────────────────────────────────────── */}
          <div className="lg:overflow-y-auto lg:max-h-full">
            <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />

            <div className="flex items-center gap-2 mb-1">
              <Heart size={20} className="text-primary" />
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent">
                What can you offer others here?
              </h1>
            </div>
            <p className="text-sm text-muted-foreground mb-2">
              Add up to 3 things you can offer, share, or provide to others.
            </p>
            <p className="text-sm text-muted-foreground/70 mb-6">
              Share this as if you're telling someone exactly what you could do
              for them.
            </p>

            {/* Added gives list */}
            {gives.length > 0 && (
              <div className="space-y-2 mb-6">
                {gives.map((g, i) =>
                  editingIndex === i ? (
                    <div
                      key={i}
                      className="bg-surface border border-primary/30 rounded-xl px-4 py-3 space-y-3"
                    >
                      <div className="space-y-1">
                        <textarea
                          value={editDesc}
                          onChange={(e) => {
                            setEditDesc(e.target.value);
                            setEditDescError(null);
                          }}
                          rows={3}
                          className="w-full px-3 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                        />
                        {editDescError && (
                          <p className="text-xs text-destructive">
                            {editDescError}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <select
                          value={editCategory}
                          onChange={(e) => {
                            setEditCategory(e.target.value);
                            setEditCategoryError(null);
                          }}
                          className="w-full px-3 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
                        >
                          <option value="">Select...</option>
                          {DREAM_GIVE_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        {editCategoryError && (
                          <p className="text-xs text-destructive">
                            {editCategoryError}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={handleSaveEdit}
                          className="flex-1"
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingIndex(null)}
                          className="flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      key={i}
                      className="flex items-start justify-between gap-3 bg-surface-2 border border-border rounded-xl px-4 py-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground leading-snug">
                          {g.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <Badge variant="primary" className="text-[10px]">
                            {g.category}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(i)}
                          className="text-muted-foreground hover:text-primary transition-colors"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveGive(i)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}

            {/* Add give form, hidden at limit */}
            {gives.length < 3 && (
              <div className="bg-surface border border-border rounded-xl p-4 space-y-3 mb-4">
                <div className="space-y-1">
                  <label
                    htmlFor="fld-step-gives-350"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    Give Description *
                  </label>
                  <textarea
                    id="fld-step-gives-350"
                    ref={textareaRef}
                    value={descInput}
                    onChange={(e) => {
                      setDescInput(e.target.value);
                      setDescError(null);
                    }}
                    placeholder={
                      placeholders[placeholderIndex % placeholders.length]
                    }
                    rows={3}
                    className="w-full px-3 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                  />
                  {descError && (
                    <p className="text-xs text-destructive">{descError}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="fld-step-gives-372"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    Category *
                  </label>
                  <select
                    id="fld-step-gives-372"
                    value={categoryInput}
                    onChange={(e) => {
                      setCategoryInput(e.target.value);
                      setCategoryError(null);
                    }}
                    className="w-full px-3 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
                  >
                    <option value="">Select...</option>
                    {DREAM_GIVE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {categoryError && (
                    <p className="text-xs text-destructive">{categoryError}</p>
                  )}
                </div>

                {limitError && (
                  <p className="text-xs text-destructive">{limitError}</p>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAdd}
                  className="w-full"
                >
                  + Add Give
                </Button>
              </div>
            )}

            {limitError && gives.length >= 3 && (
              <p className="text-xs text-destructive mb-4">{limitError}</p>
            )}

            <p className="text-xs text-muted-foreground/60 text-center mb-3">
              Your information is private and never shared without your
              permission.
            </p>

            <div className="flex gap-3">
              <Button variant="outline" onClick={onBack} className="flex-1">
                ← Back
              </Button>
              <Button
                variant="primary"
                onClick={handleNext}
                disabled={gives.length < 3}
                className="flex-1"
              >
                Next →
              </Button>
            </div>
            {gives.length < 3 && (
              <p className="text-sm text-foreground/70 font-medium text-center mt-3">
                You must add 3. Thoughtful &amp; intentional input = better
                results.
              </p>
            )}
          </div>

          {/* ── Right panel, Calibration + AI suggestions ──────────── */}
          <div
            className="flex flex-col gap-4 lg:overflow-y-auto lg:max-h-full"
            style={{ scrollbarWidth: "none" }}
          >
            {calibration?.giveLow && calibration?.giveHigh && (
              <SpectrumPrimer
                type="give"
                lowExample={calibration.giveLow}
                highExample={calibration.giveHigh}
                descriptor={calibration.giveDescriptor}
              />
            )}
            {aiSuggestions.length > 0 && (
              <div className="bg-surface-2 border border-primary/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Heart size={13} className="text-primary/70" />
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Suggested Gives
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground/60 mb-4">
                  What {eventName} is looking for in this room.
                </p>

                <div className="space-y-2">
                  {aiSuggestions.slice(0, 3).map((suggestion, i) => (
                    <div
                      key={i}
                      className="bg-primary/[0.01] border border-primary/15 rounded-xl px-4 py-3"
                    >
                      <p className="text-sm text-foreground leading-snug mb-2">
                        {suggestion.description}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="primary" className="text-[10px]">
                          {suggestion.category}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => handleUseSuggestion(suggestion)}
                          className="text-xs text-primary font-medium hover:underline whitespace-nowrap shrink-0"
                        >
                          I can offer this.
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {inspirationDreams.length > 0 && (
              <div className="bg-surface-2 border border-primary/10 rounded-xl p-5">
                <div className="flex  flex-col gap-2 mb-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    Recent Dreams
                  </p>
                  <p className="text-[11px] text-muted-foreground/60 mb-4">
                    The most recently requested things members in this community
                    are looking for.
                  </p>

                  {isLoadingInspirationDreams && (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="h-14 bg-surface-2 border border-border rounded-lg animate-pulse"
                        />
                      ))}
                    </div>
                  )}

                  {!isLoadingInspirationDreams &&
                    inspirationDreams.length > 0 && (
                      <div className="space-y-2">
                        {inspirationDreams.slice(0, 3).map((dream, i) => (
                          <div
                            key={i}
                            className="bg-primary/[0.01] border border-primary/15 rounded-xl px-3 py-3"
                          >
                            <div className="flex items-start gap-2 mb-2">
                              <span className="text-primary/90 shrink-0 mt-0.5 text-xs leading-none">
                                ✦
                              </span>
                              <p className="text-xs text-muted-foreground leading-snug">
                                {dream.description}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUseInspiration(dream)}
                              className="text-[11px] text-muted-foreground/60 hover:text-foreground transition-colors font-medium"
                            >
                              Use as inspiration →
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <PolishReviewModal
        isOpen={polishOpen}
        loading={polishLoading}
        original={polishOriginal}
        polished={polishPolished}
        noun="Give"
        onAccept={commitGive}
        onEdit={handlePolishEdit}
        onClose={handlePolishEdit}
      />
    </div>
  );
}
