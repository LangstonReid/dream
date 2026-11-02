"use client";

/**
 * One Dream or one Give, start to finish.
 *
 * Chip → (fork answer) → edit the sentence. The template arrives fully filled
 * with its example in ghost text; the attendee replaces what is theirs and
 * keeps what already fits. Nothing here asks for "Done when" or "By when":
 * those are inferred and confirmed with one tap on the review screen.
 */

import { useState } from "react";

import {
  type ChipDef,
  chipForCategory,
  type ForkAnswer,
} from "@/lib/onboarding/chip-tree";
import {
  customTemplate,
  getCategory,
  renderSentence,
  resolveTemplate,
} from "@/lib/onboarding/templates";
import type {
  CategoryKey,
  DraftEntry,
  Side,
  TemplateDef,
} from "@/lib/onboarding/types";
import { CategoryPicker } from "./category-picker";
import { SentenceEditor, type SlotState } from "./sentence-editor";

export interface EntryErrors {
  category?: string;
  slots?: string[];
  /** Set when the sentence is still character-identical to the example. */
  example?: string;
}

/** The template a draft is building against. */
export function templateOf(side: Side, draft: DraftEntry): TemplateDef {
  return draft.enteredAsCustom
    ? customTemplate(side)
    : resolveTemplate(side, draft.category, draft.subTemplate);
}

/** Seeds a draft's slots from a template's example, all in ghost state. */
export function ghostSeed(template: TemplateDef): {
  slots: Record<string, string>;
  states: Record<string, SlotState>;
} {
  const slots: Record<string, string> = { ...template.exampleSlots };
  const states: Record<string, SlotState> = {};
  for (const name of Object.keys(template.slots)) states[name] = "ghost";
  return { slots, states };
}

export function EntryComposer({
  side,
  index,
  total,
  draft,
  states,
  errors,
  onChange,
  onStates,
  onFreeLine,
}: {
  side: Side;
  index: number;
  total: number;
  draft: DraftEntry;
  states: Record<string, SlotState>;
  errors: EntryErrors;
  onChange: (
    patch: Partial<DraftEntry>,
    nextStates?: Record<string, SlotState>,
  ) => void;
  onStates: (states: Record<string, SlotState>) => void;
  onFreeLine: () => void;
}) {
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [pendingSwitch, setPendingSwitch] = useState<{
    chip: ChipDef;
    answer?: ForkAnswer;
  } | null>(null);

  const template = templateOf(side, draft);
  const chip = draft.category
    ? chipForCategory(side, draft.category)
    : undefined;
  const touched = Object.values(states).some((s) => s !== "ghost");

  function load(category: CategoryKey, subTemplate: string | null) {
    const next = resolveTemplate(side, category, subTemplate);
    const seed = ghostSeed(next);
    setActiveSlot(null);
    onChange(
      {
        category,
        subTemplate,
        templateId: next.id,
        enteredAsCustom: false,
        slots: seed.slots,
        doneWhen: side === "dream" ? (next.doneWhen?.default ?? "") : "",
      },
      seed.states,
    );
  }

  /**
   * Tapping a forked chip clears whatever template was on screen, so the
   * fork question stands alone rather than sitting above a stale sentence
   * from the category the attendee just moved away from.
   */
  function openFork(nextChip: ChipDef) {
    if (!draft.category && !draft.enteredAsCustom) return;
    if (touched) {
      setPendingSwitch({ chip: nextChip });
      return;
    }
    setActiveSlot(null);
    onChange(
      {
        category: null,
        subTemplate: null,
        templateId: null,
        enteredAsCustom: false,
        slots: {},
        doneWhen: "",
      },
      {},
    );
  }

  function pick(nextChip: ChipDef, answer?: ForkAnswer) {
    const category = answer?.category ?? nextChip.category;
    if (!category) return;
    const sub = answer?.subTemplate ?? null;
    const same =
      category === draft.category && sub === (draft.subTemplate ?? null);
    if (same) return;
    // Switching type throws away edits, so ask first once anything is touched.
    if (touched) {
      setPendingSwitch({ chip: nextChip, answer });
      return;
    }
    load(category, sub);
  }

  return (
    <section className="rounded-lg border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3
          className="text-[15px] uppercase tracking-[0.16em]"
          // The organizer's second colour, as the client's setup preview draws it.
          style={{ color: "var(--event-secondary)" }}
        >
          {side === "dream" ? "Dream" : "Give"}{" "}
          {/* The position is the part worth seeing at a glance. */}
          <span className="text-[17px] font-bold">{index + 1}</span> of {total}
        </h3>
      </div>

      <div className="flex flex-col gap-5">
        <CategoryPicker
          side={side}
          selectedChipId={chip?.id ?? null}
          selectedCategory={draft.category}
          subTemplate={draft.subTemplate}
          error={errors.category}
          onPick={pick}
          onForkOpen={openFork}
          onFreeLine={onFreeLine}
        />

        {pendingSwitch && (
          <div className="rounded-lg border border-warning-bd bg-warning-bg p-4">
            <p className="mb-3 text-[14px] text-foreground">
              Start over with a different type?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingSwitch(null)}
                className="rounded-pill border border-border bg-surface px-4 py-2 text-[13px] font-bold text-text-dim"
              >
                Keep what I have
              </button>
              <button
                type="button"
                onClick={() => {
                  const { chip: c, answer } = pendingSwitch;
                  setPendingSwitch(null);
                  const category = answer?.category ?? c.category;
                  if (category) {
                    load(category, answer?.subTemplate ?? null);
                    return;
                  }
                  // A forked chip with no answer yet: clear back to the question.
                  setActiveSlot(null);
                  onChange(
                    {
                      category: null,
                      subTemplate: null,
                      templateId: null,
                      enteredAsCustom: false,
                      slots: {},
                      doneWhen: "",
                    },
                    {},
                  );
                }}
                className="rounded-pill bg-primary px-4 py-2 text-[13px] font-bold text-primary-foreground"
              >
                Start over
              </button>
            </div>
          </div>
        )}

        {draft.enteredAsCustom && draft.freeText ? (
          <div className="border-t border-border pt-5">
            <p className="rounded-lg border border-border bg-surface px-5 py-5 text-[19px] leading-[1.85] text-foreground sm:text-[21px]">
              {draft.freeText}
            </p>
            <button
              type="button"
              onClick={onFreeLine}
              className="mt-3 text-[13px] font-bold text-primary underline underline-offset-4 hover:opacity-80"
            >
              Edit your wording
            </button>
          </div>
        ) : draft.category ? (
          <div className="border-t border-border pt-5">
            <SentenceEditor
              template={template}
              values={draft.slots}
              states={states}
              missing={errors.slots ?? []}
              activeSlot={activeSlot}
              onActivate={setActiveSlot}
              onChange={(slot, value) => {
                onChange({ slots: { ...draft.slots, [slot]: value } });
                onStates({ ...states, [slot]: "filled" });
              }}
              onKeep={(slot) => onStates({ ...states, [slot]: "kept" })}
            />

            {errors.example && (
              <p role="alert" className="mt-3 text-[13px] text-danger-fg">
                {errors.example}
              </p>
            )}

            <p className="mt-3 text-[12px] text-text-faint">
              {renderSentence(template, draft.slots).length} characters
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Re-exported so the flow can label a stored category without the chip tree. */
export { getCategory };
