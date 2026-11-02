"use client";

/**
 * The chip grid that opens every entry.
 *
 * Eleven chips, all visible, no "More". Chips that cover more than one key
 * open a fork row underneath: a plain question with plain answers. Under the
 * grid, always, the free line for anyone whose thing does not fit a chip.
 */

import { useEffect, useState } from "react";

import type { ChipDef, ForkAnswer } from "@/lib/onboarding/chip-tree";
import type { CategoryKey, Side } from "@/lib/onboarding/types";
import { useOnboarding } from "../config";

const chipClass = (selected: boolean) =>
  [
    "rounded-pill border px-4 py-2 text-[14px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    selected
      ? "border-primary bg-primary font-bold text-primary-foreground"
      : "border-border bg-background text-text-dim hover:border-primary hover:text-foreground",
  ].join(" ");

/**
 * Fork answers are full-width choices, not small pills.
 *
 * The fork sits where the sentence would be and nothing else renders until it
 * is answered, so it has to read as the question standing in the way, not as a
 * footnote above a template.
 */
const answerClass = (selected: boolean) =>
  [
    "w-full rounded-lg border px-5 py-4 text-left text-[16px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    selected
      ? "border-primary bg-primary font-bold text-primary-foreground"
      : "border-border-strong bg-surface font-bold text-foreground hover:border-primary hover:bg-primary/[0.04]",
  ].join(" ");

export function CategoryPicker({
  side,
  selectedChipId,
  selectedCategory,
  subTemplate,
  error,
  onPick,
  onForkOpen,
  onFreeLine,
}: {
  side: Side;
  selectedChipId: string | null;
  selectedCategory: CategoryKey | null;
  subTemplate: string | null;
  error?: string;
  /** A chip with no fork resolves immediately; a forked chip waits for an answer. */
  onPick: (chip: ChipDef, answer?: ForkAnswer) => void;
  /** A forked chip was tapped. Any template already on screen must clear. */
  onForkOpen: (chip: ChipDef) => void;
  onFreeLine: () => void;
}) {
  const { config } = useOnboarding();
  const chips = config.chips[side];

  /**
   * The chip that looks selected.
   *
   * Tracked here rather than derived from the stored category, because a
   * forked chip has no category until its answer is picked. Deriving alone
   * meant forked chips loaded their fork row while still rendering unselected,
   * so five of the twelve never confirmed the tap.
   */
  const [tapped, setTapped] = useState<string | null>(selectedChipId);

  // A new entry resets the draft, so the visual follows it back.
  useEffect(() => {
    if (selectedChipId) setTapped(selectedChipId);
  }, [selectedChipId]);

  const activeChipId = tapped ?? selectedChipId;
  const active = chips.find((c) => c.id === activeChipId);
  const forkOpen = active?.fork;

  const isAnswerSelected = (a: ForkAnswer) =>
    a.category === selectedCategory &&
    (a.subTemplate ?? null) === (subTemplate ?? null);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={chip.id === activeChipId}
            onClick={() => {
              setTapped(chip.id);
              if (chip.fork) onForkOpen(chip);
              else onPick(chip);
            }}
            className={chipClass(chip.id === activeChipId)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-danger-fg">
          {error}
        </p>
      )}

      {forkOpen && (
        <div className="ob-fork flex flex-col gap-3 border-t border-border pt-5">
          <p className="text-[18px] font-bold leading-tight text-heading">
            {forkOpen.question}
          </p>
          <div className="flex flex-col gap-2">
            {forkOpen.answers.map((answer) => (
              <button
                key={answer.label}
                type="button"
                aria-pressed={isAnswerSelected(answer)}
                onClick={() => active && onPick(active, answer)}
                className={answerClass(isAnswerSelected(answer))}
              >
                {answer.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!forkOpen && active?.meaning && (
        <p className="text-[13px] leading-5 text-text-faint">
          {active.meaning}
        </p>
      )}

      {config.freeWrite.enabled && (
        <button
          type="button"
          onClick={onFreeLine}
          className="self-start text-[13px] text-text-dim underline underline-offset-4 transition hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Or just say it in your own words.
        </button>
      )}
    </div>
  );
}
