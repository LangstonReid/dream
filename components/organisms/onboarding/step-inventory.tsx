"use client";

/**
 * The optional screen between the last dream and Give 1.
 *
 * Three plain questions. Nothing here is required and nothing here is stored
 * as an entry: the answers exist so Give 1 can open with candidates instead of
 * a blank grid, which is the hardest moment in the flow.
 */

import type { Inventory } from "@/lib/onboarding/suggest-gives";
import { Field, inputClass, StepHeader } from "./fields";

const QUESTIONS: Array<{
  key: keyof Inventory;
  label: string;
  hint: string;
}> = [
  { key: "work", label: "What do you do?", hint: "e.g. I run a design studio" },
  {
    key: "askedFor",
    label: "What do people already ask you for?",
    hint: "e.g. portfolio reviews",
  },
  {
    key: "access",
    label: "What do you have access to?",
    hint: "an audience, a space, a budget, people",
  },
];

export function StepInventory({
  inventory,
  onChange,
}: {
  inventory: Inventory;
  onChange: (patch: Partial<Inventory>) => void;
}) {
  return (
    <div>
      <StepHeader
        eyebrow="Before your offers"
        title="Three quick questions."
        subtitle="Skip any of these. They only help us suggest what you could offer."
      />

      <div className="flex max-w-[640px] flex-col gap-5">
        {QUESTIONS.map((q) => (
          <Field
            key={q.key}
            label={q.label}
            htmlFor={`inv-${q.key}`}
            required={false}
            hint={q.hint}
          >
            <input
              id={`inv-${q.key}`}
              className={inputClass}
              value={inventory[q.key]}
              onChange={(e) => onChange({ [q.key]: e.target.value })}
              placeholder={q.hint}
            />
          </Field>
        ))}
      </div>
    </div>
  );
}
