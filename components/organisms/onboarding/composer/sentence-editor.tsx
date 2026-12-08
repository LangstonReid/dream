"use client";

/**
 * The sentence card. The hero of the screen.
 *
 * It loads fully filled with the template's example, in ghost text, so the
 * attendee edits a finished sentence instead of composing an empty one.
 * Tapping a slot clears just that slot and opens its picker; the rest stays
 * ghosted until touched. A ghosted slot can also be kept as-is with one tap,
 * which turns it solid. Nothing ghosted ever submits silently.
 */

import { useEffect, useRef } from "react";

import { presetAllowsJargon } from "@/lib/onboarding/chip-tree";
import { fitAfterDeterminer, slotOrder } from "@/lib/onboarding/templates";
import {
  SLOT_MAX_LENGTH,
  SLOT_SOFT_LIMIT,
  type TemplateDef,
} from "@/lib/onboarding/types";

/** How a slot is currently standing. */
export type SlotState = "ghost" | "kept" | "filled";

function tokenize(sentence: string) {
  const out: Array<
    { kind: "text"; value: string } | { kind: "slot"; name: string }
  > = [];
  let last = 0;
  for (const match of sentence.matchAll(/\{(\w+)\}/g)) {
    const start = match.index ?? 0;
    if (start > last)
      out.push({ kind: "text", value: sentence.slice(last, start) });
    out.push({ kind: "slot", name: match[1] });
    last = start + match[0].length;
  }
  if (last < sentence.length)
    out.push({ kind: "text", value: sentence.slice(last) });
  return out;
}

const VOWEL_SOUND = /^(hour|honest|honou?r|MVP|HR|SEO|MBA|NDA|RFP|8|11|18)/i;
const CONSONANT_SOUND = /^(uni|use|user|euro|one-|once)/i;
const takesAn = (v: string) => {
  const w = v.trim();
  if (!w) return false;
  if (VOWEL_SOUND.test(w)) return true;
  if (CONSONANT_SOUND.test(w)) return false;
  return /^[aeiou]/i.test(w);
};

export function SentenceEditor({
  template,
  values,
  states,
  missing,
  activeSlot,
  onActivate,
  onChange,
  onKeep,
}: {
  template: TemplateDef;
  /** Every slot always has a value: the example seeds it. */
  values: Record<string, string>;
  states: Record<string, SlotState>;
  missing: string[];
  activeSlot: string | null;
  onActivate: (slot: string | null) => void;
  onChange: (slot: string, value: string) => void;
  onKeep: (slot: string) => void;
}) {
  const order = slotOrder(template);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeSlot) inputRef.current?.focus();
  }, [activeSlot]);

  const def = activeSlot ? template.slots[activeSlot] : null;
  const activeValue = activeSlot ? (values[activeSlot] ?? "") : "";
  const chips = def
    ? [...def.chips, ...(presetAllowsJargon() ? (def.jargonChips ?? []) : [])]
    : [];

  /** Move to the next slot still in ghost, or close when there is none. */
  function advance(from: string) {
    const rest = order.slice(order.indexOf(from) + 1);
    const next = rest.find((n) => states[n] === "ghost");
    onActivate(next ?? null);
  }

  const tokens = tokenize(template.sentence);

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg border border-border bg-surface px-5 py-5 text-[19px] leading-[1.85] text-foreground sm:text-[21px]">
        {tokens.map((token, i) => {
          if (token.kind === "text") {
            // Fix the article against whatever value the next slot holds.
            const next = tokens[i + 1];
            if (next?.kind === "slot") {
              const value = values[next.name] ?? "";
              const corrected = token.value.replace(
                /\b(a|A|an|An)(\s)$/,
                (_, article: string, space: string) => {
                  const word = takesAn(value) ? "an" : "a";
                  return (
                    (article[0] === article[0].toUpperCase()
                      ? word[0].toUpperCase() + word.slice(1)
                      : word) + space
                  );
                },
              );
              // biome-ignore lint/suspicious/noArrayIndexKey: static token list
              return <span key={i}>{corrected}</span>;
            }
            // biome-ignore lint/suspicious/noArrayIndexKey: static token list
            return <span key={i}>{token.value}</span>;
          }

          const state = states[token.name] ?? "ghost";
          const flagged = missing.includes(token.name);

          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: static token list
              key={i}
              type="button"
              onClick={() =>
                onActivate(activeSlot === token.name ? null : token.name)
              }
              className={[
                "mx-0.5 inline rounded-sm border-b-2 px-1.5 py-0.5 text-left align-baseline transition",
                activeSlot === token.name
                  ? "border-primary bg-primary/10 text-foreground"
                  : flagged
                    ? "border-danger-fg bg-danger-bg text-danger-fg"
                    : state === "filled"
                      ? "border-border-strong font-bold text-foreground hover:bg-primary/5"
                      : state === "kept"
                        ? "border-border-strong text-foreground hover:bg-primary/5"
                        : "border-dashed border-border-strong text-foreground/45 hover:border-primary",
              ].join(" ")}
            >
              {fitAfterDeterminer(
                tokens[i - 1]?.kind === "text"
                  ? (tokens[i - 1] as { value: string }).value
                  : "",
                values[token.name] || template.slots[token.name]?.hint || "",
              )}
            </button>
          );
        })}
      </p>

      {activeSlot && def && (
        <div className="ob-picker rounded-lg border border-primary/30 bg-primary/[0.04] p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-primary">
              {def.hint}
            </p>
            <div className="flex items-center gap-3">
              {states[activeSlot] === "ghost" && (
                <button
                  type="button"
                  onClick={() => {
                    onKeep(activeSlot);
                    advance(activeSlot);
                  }}
                  className="text-[13px] font-bold text-primary hover:opacity-80"
                >
                  Keep this
                </button>
              )}
              <button
                type="button"
                onClick={() => onActivate(null)}
                className="text-[13px] font-bold text-text-dim hover:text-foreground"
              >
                Done
              </button>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    onChange(activeSlot, chip);
                    advance(activeSlot);
                  }}
                  className={[
                    "rounded-pill border px-3 py-1.5 text-[13px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    activeValue === chip && states[activeSlot] === "filled"
                      ? "border-primary bg-primary font-bold text-primary-foreground"
                      : "border-border bg-surface text-text-dim hover:border-primary hover:text-foreground",
                  ].join(" ")}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <input
            ref={inputRef}
            value={states[activeSlot] === "ghost" ? "" : activeValue}
            maxLength={SLOT_MAX_LENGTH}
            type={def.type === "link" ? "url" : "text"}
            inputMode={def.type === "number" ? "numeric" : undefined}
            onChange={(e) => onChange(activeSlot, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                advance(activeSlot);
              }
            }}
            placeholder={chips.length > 0 ? "or type your own" : def.hint}
            className="w-full rounded-sm border border-border bg-background px-3 py-2.5 text-base text-foreground placeholder:text-text-faint focus:border-primary focus:outline-none sm:text-[15px]"
          />

          {activeValue.length > SLOT_SOFT_LIMIT && (
            <p className="mt-2 text-[12px] text-text-faint">
              Shorter is stronger. Aim for about 8 words.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
