"use client";

/**
 * Step 4: what a match looks like.
 *
 * A read-only breather between writing and reviewing: here is who the room
 * already holds for what you just asked. In the demo these come from the mock
 * dataset, matched on the categories chosen in steps 2 and 3.
 */

import { StepHeader } from "./fields";
import { MatchedPairs } from "./matched-pairs";

export function StepPreview({
  stepNumber,
  stepCount,
}: {
  stepNumber: number;
  stepCount: number;
}) {
  return (
    <div>
      <StepHeader
        eyebrow={`Step ${stepNumber} of ${stepCount}`}
        title="Here is who's already in & matched"
        subtitle="We make real introductions for you based on what you've shared!"
      />

      <MatchedPairs />

      <p className="mt-6 text-[14px] leading-6 text-text-faint">
        One final step left, <strong className="font-bold">review</strong> what
        you've shared and <strong className="font-bold">press finish!</strong>
      </p>
    </div>
  );
}
