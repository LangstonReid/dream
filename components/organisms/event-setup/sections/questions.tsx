"use client";

/**
 * Questions.
 *
 * What you ask, and how long it takes. The step strip at the top is the point
 * of the section: toggling a step off collapses its segment and rolls the
 * minutes down, so the organizer feels the flow getting shorter rather than
 * reading about it.
 */

import { useEffect, useRef, useState } from "react";

import {
  activeSteps,
  type FieldMode,
  timeEstimate,
} from "@/lib/organizer/setup-defaults";
import {
  Field,
  Group,
  Locked,
  Segmented,
  SoonRow,
  Stepper,
  Toggle,
} from "../controls";
import type { SectionProps } from "./types";

/** Every step the flow can contain, in order, so removals read as gaps closing. */
const ALL_STEPS = [
  { id: "welcome", label: "Welcome" },
  { id: "details", label: "Details" },
  { id: "warmup", label: "Warm-up" },
  { id: "dreams", label: "Dreams" },
  { id: "gives", label: "Gives" },
  { id: "social", label: "Who's here" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

/** Counts to the new value rather than jumping, so the drop is legible. */
function useRolledNumber(target: number): number {
  const [shown, setShown] = useState(target);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (shown === target) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(target);
      return;
    }
    frame.current = window.setTimeout(
      () => setShown((v) => v + Math.sign(target - v)),
      90,
    );
    return () => {
      if (frame.current) window.clearTimeout(frame.current);
    };
  }, [target, shown]);

  return shown;
}

const PHONE_REGIONS = [
  { code: "US", label: "United States" },
  { code: "CA", label: "Canada" },
  { code: "GB", label: "United Kingdom" },
  { code: "IE", label: "Ireland" },
  { code: "AU", label: "Australia" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "ES", label: "Spain" },
  { code: "IN", label: "India" },
  { code: "SG", label: "Singapore" },
];

export function QuestionsSection({
  draft,
  patch,
  onFocusField,
}: SectionProps): React.ReactElement {
  const q = draft.questions;
  const minutes = timeEstimate(q);
  const rolled = useRolledNumber(minutes);
  const active = new Set(activeSteps(q).map((s) => s.id));

  const set = <K extends keyof typeof q>(key: K, value: (typeof q)[K]) =>
    patch({ questions: { ...q, [key]: value } });

  return (
    <>
      {/* The live readout. Deliberately here and not in the preview column:
          this is the feedback loop the section exists for. */}
      <div className="mb-7 rounded-lg border border-border bg-surface-2 px-4 py-3">
        <div className="flex items-end gap-0.5">
          {ALL_STEPS.map((step) => {
            const on = active.has(step.id);
            return (
              <div
                key={step.id}
                className={[
                  "overflow-hidden transition-all duration-200 ease-out motion-reduce:transition-none",
                  on ? "flex-1 opacity-100" : "w-0 flex-none opacity-0",
                ].join(" ")}
              >
                <span className="block h-1.5 rounded-full bg-primary" />
                <span className="mt-1 block truncate text-[10px] text-text-faint">
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2.5 text-[13px] font-bold tabular-nums text-heading">
          About {rolled} {rolled === 1 ? "minute" : "minutes"}
        </p>
      </div>

      <Group label="Asks">
        <Stepper
          label="Dreams requested"
          value={q.dreamsRequested}
          min={1}
          max={3}
          onChange={(value) => set("dreamsRequested", value)}
          onFocus={() => onFocusField("dreams", "chips")}
          helper="We ask for this many. One is enough to join."
        />
        <Stepper
          label="Gives requested"
          value={q.givesRequested}
          min={0}
          max={3}
          onChange={(value) => set("givesRequested", value)}
          onFocus={() => onFocusField("gives", null)}
          helper="Zero turns the Gives step off entirely."
        />
        {q.givesRequested === 0 && (
          <p className="rounded-sm border border-warning-bd bg-warning-bg px-2.5 py-2 text-[12px] leading-snug text-warning-fg">
            Matching needs a give from someone. An ask-only room gets matches
            only where another attendee has already offered something.
          </p>
        )}
      </Group>

      <Group label="Identity fields">
        <Locked
          label="First name, last name, email"
          value="Always required"
          reason="Needed to make an introduction."
        />
        <Segmented
          label="Phone"
          value={q.fields.phone}
          onChange={(value) =>
            set("fields", { ...q.fields, phone: value as FieldMode })
          }
          onFocus={() => onFocusField("details", "identity")}
          options={[
            { id: "required", label: "Required" },
            { id: "optional", label: "Optional" },
            { id: "hidden", label: "Hidden" },
          ]}
        />
        {q.fields.phone !== "hidden" && (
          <Field
            label={`Phone regions (${q.phoneRegions.length} selected)`}
            helper="The dialling codes attendees can pick from."
          >
            <div className="flex flex-wrap gap-1.5">
              {PHONE_REGIONS.map((region) => {
                const on = q.phoneRegions.includes(region.code);
                return (
                  <button
                    key={region.code}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        "phoneRegions",
                        on
                          ? q.phoneRegions.filter((c) => c !== region.code)
                          : [...q.phoneRegions, region.code],
                      )
                    }
                    className={[
                      "rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                      on
                        ? "border-primary bg-primary-tint text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    ].join(" ")}
                  >
                    {region.code}
                  </button>
                );
              })}
            </div>
          </Field>
        )}
        <Segmented
          label="Personal link"
          value={q.fields.personalLink}
          onChange={(value) =>
            set("fields", { ...q.fields, personalLink: value as FieldMode })
          }
          onFocus={() => onFocusField("details", "identity")}
          options={[
            { id: "required", label: "Required" },
            { id: "optional", label: "Optional" },
            { id: "hidden", label: "Hidden" },
          ]}
        />
      </Group>

      <Group label="Optional block">
        {(
          [
            ["linkedin", "LinkedIn"],
            ["country", "Country"],
            ["instagram", "Instagram"],
          ] as const
        ).map(([key, label]) => (
          <Toggle
            key={key}
            label={label}
            checked={q.optionalBlock[key]}
            onFocus={() => onFocusField("details", "optional")}
            onChange={(checked) =>
              set("optionalBlock", { ...q.optionalBlock, [key]: checked })
            }
          />
        ))}
        {!q.optionalBlock.linkedin &&
          !q.optionalBlock.country &&
          !q.optionalBlock.instagram && (
            <p className="text-[12px] leading-snug text-text-faint">
              With all three off, the block and its heading disappear.
            </p>
          )}
      </Group>

      <Group label="Steps">
        <Toggle
          label="Warm-up questions"
          checked={q.steps.warmup}
          onChange={(checked) => set("steps", { ...q.steps, warmup: checked })}
          helper="Attendees see three optional questions: what they do, what people ask them for, and what they have access to. Skipping is one tap."
        />
        <SoonRow
          label="Reword the warm-up questions"
          helper="Write your own three questions."
        />
        <Toggle
          label="Who's already here"
          checked={q.steps.socialProof}
          onFocus={() => onFocusField("review", null)}
          onChange={(checked) =>
            set("steps", { ...q.steps, socialProof: checked })
          }
          helper="Attendees see three example pairs, so they know what a match looks like before they write anything."
        />
      </Group>

      <Group label="Custom fields">
        <SoonRow
          label="Ask for something of your own"
          helper="Cohort year, chapter, dietary needs. Always optional for attendees."
        />
      </Group>
    </>
  );
}
