"use client";

import { useState } from "react";
import { X, Heart } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { Badge } from "@/components/atoms/badge";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { StepIndicator } from "./step-indicator";

export interface GiveEntry {
  description: string;
  category: string;
  tags: string[];
}

interface SampleDream {
  description: string;
  category: string | null;
}

interface StepGivesProps {
  gives: GiveEntry[];
  sampleDreams: SampleDream[];
  onAddGive: (give: GiveEntry) => void;
  onRemoveGive: (index: number) => void;
  onNext: () => void;
  onBack: () => void;
}

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

export function StepGives({
  gives,
  sampleDreams,
  onAddGive,
  onRemoveGive,
  onNext,
  onBack,
}: StepGivesProps) {
  const [descInput, setDescInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [descError, setDescError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  const handleAdd = () => {
    setLimitError(null);
    setDescError(null);
    setCategoryError(null);

    if (gives.length >= 3) {
      setLimitError("You can submit a maximum of 3 Gives.");
      return;
    }
    let valid = true;
    if (!descInput.trim()) {
      setDescError("Please describe your Give before adding it.");
      valid = false;
    }
    if (!categoryInput) {
      setCategoryError("Please select a category for this Give.");
      valid = false;
    }
    if (!valid) return;

    onAddGive({ description: descInput.trim(), category: categoryInput, tags: parseTags(tagsInput) });
    setDescInput("");
    setCategoryInput("");
    setTagsInput("");
  };

  const handleNext = () => {
    if (gives.length === 0) {
      setSectionError("Please add at least one Give to continue.");
      return;
    }
    setSectionError(null);
    onNext();
  };

  return (
    <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center p-6">
      <div className="max-w-lg w-full">
        <StepIndicator currentStep={3} />

        <div className="flex items-center gap-2 mb-1">
          <Heart size={20} className="text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Your Gives</h1>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          What can you offer to others? Add up to 3.
        </p>

        {/* Inspiration: anonymous dream previews */}
        {sampleDreams.length > 0 && (
          <div className="mb-6">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              What others are looking for
            </p>
            <div className="space-y-2">
              {sampleDreams.slice(0, 5).map((d, i) => (
                <div
                  key={i}
                  className="bg-white/[0.03] border border-border rounded-lg px-3 py-2.5 text-sm text-muted-foreground flex items-start gap-2"
                >
                  <span className="text-primary/60 shrink-0 mt-0.5">✦</span>
                  <span className="flex-1">{d.description}</span>
                  {d.category && (
                    <Badge variant="default" className="text-[10px] shrink-0">{d.category}</Badge>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Added gives list */}
        {gives.length > 0 && (
          <div className="space-y-2 mb-6">
            {gives.map((g, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-3 bg-white/5 border border-border rounded-xl px-4 py-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground leading-snug">{g.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <Badge variant="primary" className="text-[10px]">{g.category}</Badge>
                    {g.tags.map((t) => (
                      <span key={t} className="text-[10px] text-muted-foreground bg-white/5 px-1.5 py-0.5 rounded">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveGive(i)}
                  className="shrink-0 text-muted-foreground hover:text-destructive transition-colors mt-0.5"
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add give form — hidden at limit */}
        {gives.length < 3 && (
          <div className="bg-[#141414] border border-border rounded-xl p-4 space-y-3 mb-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Give Description *
              </label>
              <textarea
                value={descInput}
                onChange={(e) => { setDescInput(e.target.value); setDescError(null); }}
                placeholder="I can make introductions to VCs in Southeast Asia..."
                rows={3}
                className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
              />
              {descError && <p className="text-xs text-destructive">{descError}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Category *
                </label>
                <select
                  value={categoryInput}
                  onChange={(e) => { setCategoryInput(e.target.value); setCategoryError(null); }}
                  className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
                >
                  <option value="">Select...</option>
                  {DREAM_GIVE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                {categoryError && <p className="text-xs text-destructive">{categoryError}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Tags <span className="normal-case font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="vc, network, asia"
                  className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                />
                <p className="text-[10px] text-muted-foreground">Separate with commas</p>
              </div>
            </div>

            {limitError && <p className="text-xs text-destructive">{limitError}</p>}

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
    </div>
  );
}
