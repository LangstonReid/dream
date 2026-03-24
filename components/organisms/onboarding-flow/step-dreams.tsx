"use client";

import { useRef, useState } from "react";
import { X, Sparkles } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { Badge } from "@/components/atoms/badge";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { StepIndicator } from "./step-indicator";
import type { AISuggestion } from "./index";

export interface DreamEntry {
  description: string;
  category: string;
  tags: string[];
}

interface StepDreamsProps {
  dreams: DreamEntry[];
  onAddDream: (dream: DreamEntry) => void;
  onRemoveDream: (index: number) => void;
  onNext: () => void;
  onBack: () => void;
  aiSuggestions: AISuggestion[];
  isLoadingSuggestions: boolean;
  suggestionsError: string | null;
}

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

export function StepDreams({
  dreams,
  onAddDream,
  onRemoveDream,
  onNext,
  onBack,
  aiSuggestions,
  isLoadingSuggestions,
  suggestionsError,
}: StepDreamsProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [descInput, setDescInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [descError, setDescError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  const handleUseSuggestion = (suggestion: AISuggestion) => {
    setDescInput(suggestion.description);
    setCategoryInput(suggestion.category);
    setDescError(null);
    setCategoryError(null);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleAdd = () => {
    setLimitError(null);
    setDescError(null);
    setCategoryError(null);

    if (dreams.length >= 3) {
      setLimitError("You can submit a maximum of 3 Dreams.");
      return;
    }
    let valid = true;
    if (!descInput.trim()) {
      setDescError("Please describe your Dream before adding it.");
      valid = false;
    }
    if (!categoryInput) {
      setCategoryError("Please select a category for this Dream.");
      valid = false;
    }
    if (!valid) return;

    onAddDream({
      description: descInput.trim(),
      category: categoryInput,
      tags: parseTags(tagsInput),
    });
    setDescInput("");
    setCategoryInput("");
    setTagsInput("");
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
    <div className='min-h-screen bg-background py-10 px-6'>
      <div className='max-w-5xl mx-auto'>
        <div className='grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-8 items-start'>
          {/* ── Center column ─────────────────────────────────────── */}
          <div>
            <StepIndicator currentStep={2} />

            <div className='flex items-center gap-2 mb-1'>
              <Sparkles size={20} className='text-primary' />
              <h1 className='text-2xl font-bold bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>
                Your Dreams
              </h1>
            </div>
            <p className='text-sm text-muted-foreground mb-6'>
              What are you looking for or hoping to receive? Add up to 3.
            </p>

            {/* Added dreams list */}
            {dreams.length > 0 && (
              <div className='space-y-2 mb-6'>
                {dreams.map((d, i) => (
                  <div
                    key={i}
                    className='flex items-start justify-between gap-3 bg-black/5 border border-border rounded-xl px-4 py-3'
                  >
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm text-foreground leading-snug'>
                        {d.description}
                      </p>
                      <div className='flex flex-wrap items-center gap-1.5 mt-1.5'>
                        <Badge variant='primary' className='text-[10px]'>
                          {d.category}
                        </Badge>
                        {d.tags.map((t) => (
                          <span
                            key={t}
                            className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type='button'
                      onClick={() => onRemoveDream(i)}
                      className='shrink-0 text-muted-foreground hover:text-destructive transition-colors mt-0.5'
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add dream form — hidden when at limit */}
            {dreams.length < 3 && (
              <div className='bg-white border border-border rounded-xl p-4 space-y-3 mb-4'>
                <div className='space-y-1'>
                  <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                    Dream Description *
                  </label>
                  <textarea
                    ref={textareaRef}
                    value={descInput}
                    onChange={(e) => {
                      setDescInput(e.target.value);
                      setDescError(null);
                    }}
                    placeholder="I'm looking for a mentor in product management..."
                    rows={3}
                    className='w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none'
                  />
                  {descError && (
                    <p className='text-xs text-destructive'>{descError}</p>
                  )}
                </div>

                <div className='grid grid-cols-2 gap-3'>
                  <div className='space-y-1'>
                    <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                      Category *
                    </label>
                    <select
                      value={categoryInput}
                      onChange={(e) => {
                        setCategoryInput(e.target.value);
                        setCategoryError(null);
                      }}
                      className='w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none'
                    >
                      <option value=''>Select...</option>
                      {DREAM_GIVE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {categoryError && (
                      <p className='text-xs text-destructive'>
                        {categoryError}
                      </p>
                    )}
                  </div>

                  <div className='space-y-1'>
                    <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                      Tags{" "}
                      <span className='normal-case font-normal'>
                        (optional)
                      </span>
                    </label>
                    <input
                      type='text'
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder='startup, ai, saas'
                      className='w-full px-3 py-2.5 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors'
                    />
                    <p className='text-[10px] text-muted-foreground'>
                      Separate with commas
                    </p>
                  </div>
                </div>

                {limitError && (
                  <p className='text-xs text-destructive'>{limitError}</p>
                )}

                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={handleAdd}
                  className='w-full'
                >
                  + Add Dream
                </Button>
              </div>
            )}

            {limitError && dreams.length >= 3 && (
              <p className='text-xs text-destructive mb-4'>{limitError}</p>
            )}
            {sectionError && (
              <p className='text-xs text-destructive mb-4'>{sectionError}</p>
            )}

            <div className='flex gap-3'>
              <Button variant='outline' onClick={onBack} className='flex-1'>
                ← Back
              </Button>
              <Button variant='primary' onClick={handleNext} className='flex-1'>
                Next →
              </Button>
            </div>
          </div>

          {/* ── Right panel — AI suggestions ──────────────────────── */}
          <div className='bg-gray-50 border border-primary/10 rounded-2xl max-w-[800px] p-5 sticky top-6'>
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
          </div>
        </div>
      </div>
    </div>
  );
}
