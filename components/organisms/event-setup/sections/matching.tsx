"use client";

/**
 * Matching.
 *
 * Attendees feel these choices, they never see them, which is why the
 * strictness control carries a live readout against the event's real
 * suggestions rather than an abstract number.
 */

import {
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
} from "@/lib/ai-matching/match-limits";
import {
  type MatchTiming,
  STRICTNESS_SCORE,
  type Strictness,
} from "@/lib/organizer/setup-defaults";
import { Group, Locked, Segmented, Stepper, Toggle } from "../controls";
import type { SectionProps } from "./types";

export function MatchingSection({
  draft,
  patch,
  suggestionScores,
}: SectionProps): React.ReactElement {
  const m = draft.matching;
  const set = <K extends keyof typeof m>(key: K, value: (typeof m)[K]) =>
    patch({ matching: { ...m, [key]: value } });

  const threshold = STRICTNESS_SCORE[m.strictness];
  const showing = suggestionScores.filter((score) => score >= threshold).length;

  return (
    <>
      <Group label="Strictness">
        <Segmented
          value={m.strictness}
          onChange={(value) => set("strictness", value as Strictness)}
          options={[
            {
              id: "relaxed",
              label: "Relaxed",
              note: "More suggestions, some loose fits.",
            },
            { id: "balanced", label: "Balanced", note: "A middle path." },
            {
              id: "strict",
              label: "Strict",
              note: "Fewer, stronger fits. Our default.",
            },
          ]}
        />
        <p className="rounded-sm border-l-2 border-primary bg-primary-tint px-2.5 py-1.5 text-[12px] leading-snug text-heading">
          {suggestionScores.length === 0
            ? "No suggestions yet, so there is nothing to filter."
            : `At this level, ${showing} of your ${suggestionScores.length} current suggestions would show.`}
        </p>
      </Group>

      <Group label="Volume">
        <Stepper
          label="Maximum matches per attendee"
          value={m.maxPerAttendee}
          min={MIN_MATCHES_PER_PERSON}
          max={MAX_MATCHES_PER_PERSON}
          onChange={(value) => set("maxPerAttendee", value)}
          helper="Keeps any one person from being overloaded. Everyone is brought up to 3 where possible."
        />
      </Group>

      <Group label="Timing">
        <Segmented
          label="When matches go out"
          value={m.timing}
          onChange={(value) => set("timing", value as MatchTiming)}
          options={[
            {
              id: "before",
              label: "Before",
              note: "Attendees arrive already knowing who to find.",
            },
            {
              id: "during",
              label: "During",
              note: "Matches land while everyone is in the room.",
            },
            {
              id: "after",
              label: "After",
              note: "The follow-up carries the introductions.",
            },
          ]}
        />
      </Group>

      <Group label="Behaviour">
        <Toggle
          label="Notify attendees automatically when you accept"
          checked={m.autoNotify}
          onChange={(checked) => set("autoNotify", checked)}
          helper="With this off, you send from the Matches page yourself."
        />
        <Toggle
          label="Attendees may decline a match"
          checked={m.allowDecline}
          onChange={(checked) => set("allowDecline", checked)}
          helper={
            m.allowDecline
              ? undefined
              : "Turning this off is not recommended for open rooms."
          }
        />
        <Locked
          label="Contact details"
          value="Shared only after both people accept"
          reason="Contact details are only shared after both people accept. This protects your attendees."
        />
      </Group>
    </>
  );
}
