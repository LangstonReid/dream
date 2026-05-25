"use client";

import { Pencil, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button/button";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import type { AISuggestion } from "./index";
import { fetchPolished, PolishReviewModal } from "./polish-review-modal";
import { StepIndicator } from "./step-indicator";

export interface DreamEntry {
  description: string;
  category: string;
  tags: string[];
}

interface StepDreamsProps {
  eventId: string;
  token: string;
  firstName: string;
  currentStep: number;
  totalSteps: number;
  dreams: DreamEntry[];
  onAddDream: (dream: DreamEntry) => void;
  onRemoveDream: (index: number) => void;
  onUpdateDream: (index: number, dream: DreamEntry) => void;
  onNext: () => void;
  onBack: () => void;
  aiSuggestions: AISuggestion[];
  isLoadingSuggestions: boolean;
  suggestionsError: string | null;
}

export function StepDreams({
  eventId,
  token,
  firstName,
  currentStep,
  totalSteps,
  dreams,
  onAddDream,
  onRemoveDream,
  onUpdateDream,
  onNext,
  onBack,
  aiSuggestions,
  isLoadingSuggestions,
  suggestionsError,
}: StepDreamsProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [descInput, setDescInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [descError, setDescError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  // Polish confirm modal — opened after clicking "Add Dream" when we have a
  // cleaner version of what the attendee wrote.
  const [polishOpen, setPolishOpen] = useState(false);
  const [polishLoading, setPolishLoading] = useState(false);
  const [polishOriginal, setPolishOriginal] = useState("");
  const [polishPolished, setPolishPolished] = useState("");
  const [pendingCategory, setPendingCategory] = useState("");

  const firstDreamPlaceholders = [
    "I'm looking for a mentor in product management",
    "Find a technical cofounder",
    "Get my first 10 customers",
    "Break into VC",
  ];
  const laterDreamPlaceholders = [
    "Access to a warm intro to Series A investors",
    "A mentor who has scaled a B2B SaaS company",
    "Short-term stay housing in London",
  ];
  const placeholders =
    dreams.length === 0 ? firstDreamPlaceholders : laterDreamPlaceholders;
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
    setEditDesc(dreams[i].description);
    setEditCategory(dreams[i].category);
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
    onUpdateDream(editingIndex!, {
      description: editDesc.trim(),
      category: editCategory,
      tags: [],
    });
    setEditingIndex(null);
  };

  const handleUseSuggestion = (suggestion: AISuggestion) => {
    setDescInput(suggestion.description);
    setCategoryInput(suggestion.category);
    setDescError(null);
    setCategoryError(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const commitDream = (description: string) => {
    onAddDream({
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

  const handleAdd = async () => {
    setLimitError(null);
    setDescError(null);
    setCategoryError(null);

    if (dreams.length >= 3) {
      setLimitError("You can submit a maximum of 3 Dreams.");
      return;
    }
    let valid = true;
    const trimmed = descInput.trim();
    if (!trimmed) {
      setDescError("Please describe your Dream before adding it.");
      valid = false;
    }
    if (!categoryInput) {
      setCategoryError("Please select a category for this Dream.");
      valid = false;
    }
    if (!valid) return;

    // Stash the category so it survives the confirm round-trip, then ask the
    // server for a cleaner version. If nothing meaningful changed, skip the
    // modal and add straight away — "auto-correct" should be invisible when
    // there's nothing to correct.
    setPendingCategory(categoryInput);
    setPolishLoading(true);
    setPolishOpen(true);
    setPolishOriginal(trimmed);

    const { polished, changed } = await fetchPolished(
      eventId,
      token,
      "dream",
      trimmed,
    );
    setPolishPolished(polished);
    setPolishLoading(false);

    if (!changed) {
      commitDream(trimmed);
    }
  };

  const handlePolishEdit = () => {
    // Keep the original in the textarea so the user can tweak without losing work.
    setDescInput(polishOriginal);
    setCategoryInput(pendingCategory);
    setPolishOpen(false);
    setPolishOriginal("");
    setPolishPolished("");
    setPendingCategory("");
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleNext = () => {
    if (dreams.length === 0) {
      setSectionError("Please add at least one Dream to continue.");
      return;
    }
    setSectionError(null);
    onNext();
  };

  return (
    <div className="min-h-screen bg-background py-10 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-8 items-start">
          {/* ── Center column ─────────────────────────────────────── */}
          <div>
            <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />

            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={20} className="text-primary" />
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent">
                {firstName ? `Welcome, ${firstName}.` : "Your Dreams"}
              </h1>
            </div>
            <p className="text-base text-foreground mb-6">
              {dreams.length === 0
                ? "What's your biggest Dream right now? Think: one thing that would move you forward most."
                : "What's another opportunity, skill, physical thing or experience that would move your personal/career goals forward right now?"}
            </p>

            {/* Added dreams list */}
            {dreams.length > 0 && (
              <div className="space-y-2 mb-6">
                {dreams.map((d, i) =>
                  editingIndex === i ? (
                    <div
                      key={i}
                      className="bg-white border border-primary/30 rounded-xl px-4 py-3 space-y-3"
                    >
                      <div className="space-y-1">
                        <textarea
                          value={editDesc}
                          onChange={(e) => {
                            setEditDesc(e.target.value);
                            setEditDescError(null);
                          }}
                          rows={3}
                          className="w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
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
                          className="w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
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
                      className="flex items-start justify-between gap-3 bg-black/5 border border-border rounded-xl px-4 py-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground leading-snug">
                          {d.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <Badge variant="primary" className="text-[10px]">
                            {d.category}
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
                          onClick={() => onRemoveDream(i)}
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

            {/* Add dream form — hidden when at limit */}
            {dreams.length < 3 && (
              <div className="bg-white border border-border rounded-xl p-4 space-y-3 mb-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Dream Description *
                  </label>
                  <textarea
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
                    className="w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                  />
                  {descError && (
                    <p className="text-xs text-destructive">{descError}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Category *
                  </label>
                  <select
                    value={categoryInput}
                    onChange={(e) => {
                      setCategoryInput(e.target.value);
                      setCategoryError(null);
                    }}
                    className="w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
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
                  + Add Dream
                </Button>
              </div>
            )}

            {limitError && dreams.length >= 3 && (
              <p className="text-xs text-destructive mb-4">{limitError}</p>
            )}
            {sectionError && (
              <p className="text-xs text-destructive mb-4">{sectionError}</p>
            )}

            <div className="flex gap-3">
              <Button variant="outline" onClick={onBack} className="flex-1">
                ← Back
              </Button>
              <Button variant="primary" onClick={handleNext} className="flex-1">
                Next →
              </Button>
            </div>
          </div>

          {/* ── Right panel — AI suggestions ──────────────────────── */}
          {/* <div className='bg-gray-50 border border-primary/10 rounded-2xl max-w-[800px] p-5 sticky top-6'>
            <div className='flex items-center gap-2 mb-1'>
              <Sparkles size={13} className='text-primary/70' />
              <p className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                AI suggestions
              </p>
            </div>
            <p className='text-[11px] text-muted-foreground/60 mb-4'>
              Based on your role — click to prefill the form.
            </p>

            {isLoadingSuggestions && (
              <div className='space-y-2'>
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className='h-16 bg-black/[0.03] border border-border rounded-xl animate-pulse'
                  />
                ))}
              </div>
            )}

            {suggestionsError && !isLoadingSuggestions && (
              <p className='text-xs text-muted-foreground leading-relaxed'>
                {suggestionsError}
              </p>
            )}

            {!isLoadingSuggestions &&
              !suggestionsError &&
              aiSuggestions.length > 0 && (
                <div className='space-y-2'>
                  {aiSuggestions.map((suggestion, i) => (
                    <div
                      key={i}
                      className='bg-primary/[0.04] border border-primary/15 rounded-xl px-4 py-3'
                    >
                      <p className='text-sm text-foreground leading-snug mb-2'>
                        {suggestion.description}
                      </p>
                      <div className='flex items-center justify-between gap-2'>
                        <Badge variant='primary' className='text-[10px]'>
                          {suggestion.category}
                        </Badge>
                        <button
                          type='button'
                          onClick={() => handleUseSuggestion(suggestion)}
                          className='text-xs text-primary font-medium hover:underline whitespace-nowrap shrink-0'
                        >
                          Use this →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            {!isLoadingSuggestions &&
              !suggestionsError &&
              aiSuggestions.length === 0 && (
                <p className='text-xs text-muted-foreground/60'>
                  No suggestions available.
                </p>
              )}
          </div> */}
        </div>
      </div>

      <PolishReviewModal
        isOpen={polishOpen}
        loading={polishLoading}
        original={polishOriginal}
        polished={polishPolished}
        noun="Dream"
        onAccept={commitDream}
        onEdit={handlePolishEdit}
        onClose={handlePolishEdit}
      />
    </div>
  );
}
