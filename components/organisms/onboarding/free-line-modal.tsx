"use client";

/**
 * "Or just say it in your own words."
 *
 * The path for anyone whose thing does not fit a chip. Three beats:
 *
 *   1. They write it, in their own words.
 *   2. One AI suggestion appears under what they wrote, pointing at the single
 *      vaguest part. Always framed as helping them get matched, never as a
 *      correction, and never a checklist. They edit their own sentence.
 *   3. They pick the category it belongs to, then save.
 *
 * What saves is their wording. Nothing on this path pours them into a
 * template.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { track } from "@/lib/onboarding/analytics";
import type { CategoryKey, Side } from "@/lib/onboarding/types";
import { useOnboarding } from "./config";

type Phase = "writing" | "sharpening";

export function FreeLineModal({
  open,
  side,
  eventId,
  onCancel,
  onSave,
}: {
  open: boolean;
  side: Side;
  eventId: string;
  onCancel: () => void;
  /** The attendee's own sentence, plus the category they chose for it. */
  onSave: (text: string, category: CategoryKey) => void;
}) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("writing");
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryKey | null>(null);
  const [mounted, setMounted] = useState(false);
  const { token, config } = useOnboarding();
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setText("");
    setPhase("writing");
    setSuggestion(null);
    setCategory(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    fieldRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!mounted || !open) return null;

  async function sharpen() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/onboarding/${eventId}/sharpen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, side, text }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { suggestion: string | null; category: CategoryKey | null };
      };
      setSuggestion(json.data?.suggestion ?? null);
      setPhase("sharpening");
      track("onboarding.freeline_used", eventId, {
        side,
        classifiedAs: json.data?.category ?? null,
        accepted: false,
      });
    } catch {
      setSuggestion(null);
      setPhase("sharpening");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!category || !text.trim()) return;
    track("onboarding.freeline_used", eventId, {
      side,
      classifiedAs: category,
      accepted: true,
    });
    onSave(text.trim(), category);
  }

  const noun = side === "dream" ? "dream" : "give";

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Say your ${noun} in your own words`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onCancel}
        className="fixed inset-0 cursor-default bg-black/40 backdrop-blur-[3px]"
      />

      <div className="relative flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-t-xl border border-border bg-background shadow-2xl sm:max-h-[88vh] sm:rounded-xl">
        <header className="shrink-0 border-b border-border bg-surface px-6 py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
            In your own words
          </p>
          <h2 className="mt-0.5 text-[20px] font-bold leading-tight text-heading">
            {side === "dream" ? "What are you after?" : "What can you offer?"}
          </h2>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <label
            htmlFor="free-line"
            className="mb-2 block text-[13px] font-bold text-foreground"
          >
            Your {noun}
          </label>
          <textarea
            id="free-line"
            ref={fieldRef}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              side === "dream"
                ? (config.freeWrite.placeholder ??
                  "e.g. I want to finally get my film made this year")
                : "e.g. I have a dry garage people can use"
            }
            className="w-full resize-y rounded-sm border border-border bg-surface px-3.5 py-3 text-[15px] leading-[1.6] text-foreground placeholder:text-text-faint focus:border-primary focus:outline-none"
          />

          {phase === "sharpening" && (
            <div className="ob-fork mt-5 flex flex-col gap-5">
              {suggestion && (
                <div className="rounded-lg border border-accent-bd bg-accent-bg p-4">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    To match you better
                  </p>
                  <p className="text-[15px] leading-[1.6] text-foreground">
                    {suggestion}
                  </p>
                  <p className="mt-2 text-[13px] text-text-dim">
                    Edit your sentence above. Your words, not ours.
                  </p>
                </div>
              )}

              <fieldset>
                <legend className="mb-2 text-[13px] font-bold text-foreground">
                  Which category fits it best?
                </legend>
                <div className="flex flex-wrap gap-2">
                  {config.chips[side].map((chip) => {
                    const key =
                      chip.category ?? chip.fork?.answers[0]?.category;
                    if (!key) return null;
                    const selected = category === key;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCategory(key)}
                        className={[
                          "rounded-pill border px-3.5 py-2 text-[13px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                          selected
                            ? "border-primary bg-primary font-bold text-primary-foreground"
                            : "border-border bg-surface text-text-dim hover:border-primary hover:text-foreground",
                        ].join(" ")}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          )}
        </div>

        <footer className="shrink-0 border-t border-border bg-surface px-6 py-4">
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-3 text-[15px] font-bold text-text-dim transition hover:text-foreground"
            >
              Cancel
            </button>

            {phase === "writing" ? (
              <button
                type="button"
                onClick={() => void sharpen()}
                disabled={busy || !text.trim()}
                className="inline-flex min-h-11 items-center justify-center rounded-sm bg-primary px-6 text-[15px] font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Reading…" : "Continue"}
              </button>
            ) : (
              <button
                type="button"
                onClick={save}
                disabled={!category || !text.trim()}
                className="inline-flex min-h-11 items-center justify-center rounded-sm bg-primary px-6 text-[15px] font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save
              </button>
            )}
          </div>
          {phase === "sharpening" && !category && (
            <p className="mt-2 text-right text-[12px] text-text-faint">
              Pick a category to save.
            </p>
          )}
        </footer>
      </div>
    </div>,
    document.getElementById("whitelabel-scope") ?? document.body,
  );
}
