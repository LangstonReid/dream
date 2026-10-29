import type { ReactNode } from "react";

import { fill } from "@/lib/copy/account";
import { onboarding } from "@/lib/copy/onboarding";
import type { DraftEntry, Side } from "@/lib/onboarding/types";
import { EntryComposer, type EntryErrors } from "./composer/entry-composer";
import type { SlotState } from "./composer/sentence-editor";
import { StepHeader } from "./fields";

const copy = onboarding.entries;

/**
 * The emphasis is the whole ask of this screen, carried by weight.
 *
 * The display face ships in one weight and the heading already sets bold,
 * so a bold span alone would look identical. The surrounding words drop to
 * normal instead, which is what makes "most" read heavier.
 */
const TITLE: Record<Side, ReactNode> = {
  dream: (
    <>
      <span className="font-normal">{copy.dream_title_lead}</span>
      <strong className="font-bold">{copy.dream_title_emphasis}</strong>
      <span className="font-normal">{copy.dream_title_tail}</span>
    </>
  ),
  give: copy.give_title,
};

/**
 * The intro block, one per entry position.
 *
 * The first screen carries everything a first-timer needs: this is the place
 * for a real ambition, the categories lead to a template, the free line skips
 * the template, and more are coming. By the second they know all of it, so it
 * shrinks to a nudge, and by the last to a send-off. The count is the event's,
 * so an event asking for one never promises three.
 */
function introFor(side: Side, index: number, total: number): ReactNode {
  const n = index + 1;
  const last = n >= total;
  if (index === 0) {
    const first = side === "dream" ? copy.dream_first : copy.give_first;
    const count =
      total === 1
        ? side === "dream"
          ? copy.dream_count_one
          : copy.give_count_one
        : fill(
            side === "dream" ? copy.dream_count_many : copy.give_count_many,
            { total },
          );
    return `${first} ${count}`;
  }
  if (side === "dream") {
    return fill(last ? copy.dream_last : copy.dream_middle, { n });
  }
  if (last) return fill(copy.give_last, { n });
  return (
    <>
      {fill(copy.give_middle_lead, { n })}
      <strong className="font-bold text-foreground">
        {copy.give_middle_emphasis}
      </strong>
      {copy.give_middle_tail}
    </>
  );
}

function EntryIntro({
  side,
  index,
  total,
}: {
  side: Side;
  index: number;
  total: number;
}) {
  return (
    <p className="mb-6 max-w-[560px] text-[15px] leading-[1.65] text-text-dim">
      {introFor(side, index, total)}
    </p>
  );
}

export function StepEntries({
  side,
  index,
  total,
  draft,
  states,
  errors,
  onChange,
  onStates,
  onFreeLine,
  stepNumber,
  stepCount,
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
  stepNumber: number;
  /** Steps in the whole flow, which varies with what the event asks for. */
  stepCount: number;
}) {
  return (
    <div>
      <StepHeader
        eyebrow={`Step ${stepNumber} of ${stepCount}`}
        title={TITLE[side]}
        subtitle=""
      />

      <EntryIntro side={side} index={index} total={total} />

      <EntryComposer
        // A fresh instance per entry: local picker state must not leak forward.
        key={`${side}-${index}`}
        side={side}
        index={index}
        total={total}
        draft={draft}
        states={states}
        errors={errors}
        onChange={onChange}
        onStates={onStates}
        onFreeLine={onFreeLine}
      />
    </div>
  );
}
