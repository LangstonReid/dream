"use client";

/**
 * Suggested gives.
 *
 * Up to three example offers the organizer writes for the event. Attendees
 * see them above their first Give (FR-CAT-5). The preview on the right shows
 * them as they type, and nothing reaches attendees until Save.
 */

import { useId } from "react";

import { eventSetup } from "@/lib/copy/event-setup";
import type { CategoryKey } from "@/lib/onboarding/types";
import {
  attendeeChipLabel,
  type EventSetup,
} from "@/lib/organizer/setup-defaults";
import {
  MAX_SUGGESTED_GIVES,
  SUGGESTED_GIVE_MAX_LENGTH,
  type SuggestedGive,
} from "@/lib/organizer/suggested-gives";
import { Field, Group, inputClass } from "../controls";

const copy = eventSetup.suggested_gives;

export function SuggestedGivesEditor({
  draft,
  patch,
  onFocus,
}: {
  draft: EventSetup;
  patch: (partial: Partial<EventSetup>) => void;
  onFocus: () => void;
}): React.ReactElement {
  const q = draft.questions;
  const gives = q.suggestedGives;
  const idBase = useId();

  const set = (next: SuggestedGive[]) =>
    patch({ questions: { ...q, suggestedGives: next } });

  // Offer the Give categories this event shows. A category already chosen
  // stays in the list even if it was hidden afterwards, so a saved suggestion
  // never loses its category.
  const shown = draft.categories.giveShowing;
  const optionsFor = (current: CategoryKey) => {
    const rows = shown.map((entry) => ({
      key: entry.key,
      label: attendeeChipLabel(entry.key, "give", entry.labelOverride),
    }));
    return rows.some((r) => r.key === current)
      ? rows
      : [
          ...rows,
          { key: current, label: attendeeChipLabel(current, "give", null) },
        ];
  };

  const update = (index: number, change: Partial<SuggestedGive>) =>
    set(gives.map((g, i) => (i === index ? { ...g, ...change } : g)));

  return (
    <Group label={copy.label}>
      <p className="-mt-1 text-[12px] leading-snug text-text-faint">
        {copy.helper}
      </p>

      {gives.map((give, index) => {
        const id = `${idBase}-${index}`;
        return (
          <div
            // The list is short and reordered only by removal, so the position
            // is a stable identity here.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            key={index}
            className="space-y-2 rounded-md border border-border bg-surface-2 p-3"
          >
            <Field
              label={copy.row_label.replace("{n}", String(index + 1))}
              htmlFor={id}
              counter={{
                length: give.text.length,
                max: SUGGESTED_GIVE_MAX_LENGTH,
              }}
            >
              <textarea
                id={id}
                rows={2}
                value={give.text}
                placeholder={copy.placeholder}
                onFocus={onFocus}
                onChange={(e) =>
                  update(index, {
                    text: e.target.value.slice(0, SUGGESTED_GIVE_MAX_LENGTH),
                  })
                }
                className={inputClass}
              />
            </Field>
            <div className="flex items-center gap-2">
              <select
                aria-label={copy.category_label}
                value={give.category}
                onFocus={onFocus}
                onChange={(e) =>
                  update(index, { category: e.target.value as CategoryKey })
                }
                className={`${inputClass} flex-1`}
              >
                {optionsFor(give.category).map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => set(gives.filter((_, i) => i !== index))}
                className="shrink-0 rounded-sm px-2 py-2 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-danger-fg"
              >
                {copy.remove}
              </button>
            </div>
          </div>
        );
      })}

      {gives.length < MAX_SUGGESTED_GIVES ? (
        <button
          type="button"
          onClick={() => {
            onFocus();
            set([...gives, { text: "", category: shown[0]?.key ?? "help" }]);
          }}
          className="rounded-full border border-dashed border-border-strong px-3.5 py-1.5 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-tint"
        >
          + {copy.add}
        </button>
      ) : (
        <p className="text-[12px] text-text-faint">{copy.limit}</p>
      )}
    </Group>
  );
}
