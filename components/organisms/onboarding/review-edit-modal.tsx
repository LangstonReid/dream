"use client";

/**
 * The edit panel that opens over the review step.
 *
 * Opening one of these keeps you on the review step, with no jumping back through the flow
 * and no losing your place. Edits are made against a local copy of the draft,
 * so "Save changes" commits and the X (or Escape, or the backdrop) discards.
 * Nothing is written until Save, and Save refuses to close on invalid input.
 */

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { validatePersonalLink } from "@/lib/onboarding/link";
import { validateRegionalPhoneNumber } from "@/lib/onboarding/phone";
import { customTemplate, resolveTemplate } from "@/lib/onboarding/templates";
import type { DraftEntry, Side } from "@/lib/onboarding/types";
import { EntryComposer, type EntryErrors } from "./composer/entry-composer";
import type { SlotState } from "./composer/sentence-editor";
import { StepIdentity } from "./step-identity";
import type { Errors, Identity, OnboardingDraft } from "./types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type EditTarget = "identity" | "dreams" | "gives";

const TITLES: Record<EditTarget, { eyebrow: string; title: string }> = {
  identity: { eyebrow: "Editing", title: "Your details" },
  dreams: { eyebrow: "Editing", title: "What you are looking for" },
  gives: { eyebrow: "Editing", title: "What you can offer" },
};

export function ReviewEditModal({
  target,
  draft,
  onCancel,
  onSave,
}: {
  /** Which block is being edited, or null when the panel is closed. */
  target: EditTarget | null;
  draft: OnboardingDraft;
  /** Passed through so the panel offers the same chips the flow did. */
  onCancel: () => void;
  onSave: (patch: Partial<OnboardingDraft>) => void;
}) {
  // A working copy. The review screen behind the panel does not change until
  // Save, which is what makes Cancel a real discard rather than an undo.
  const [identity, setIdentity] = useState<Identity>(draft.identity);
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  /** Entries reaching this panel are finished, so nothing is ghosted. */
  const solidStates = (entry: DraftEntry): Record<string, SlotState> =>
    Object.fromEntries(
      Object.keys(entry.slots).map((name) => [name, "filled" as SlotState]),
    );
  const [identityErrors, setIdentityErrors] = useState<Errors>({});
  const [entryErrors, setEntryErrors] = useState<EntryErrors[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Re-seed the working copy every time the panel opens.
  useEffect(() => {
    if (!target) return;
    setIdentity(draft.identity);
    setEntries(target === "dreams" ? draft.dreams : draft.gives);
    setIdentityErrors({});
    setEntryErrors([]);
    setSaveError(null);
  }, [target, draft]);

  // Escape closes; the page behind must not scroll while the panel is open.
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [target, onCancel]);

  const updateEntry = useCallback(
    (index: number, patch: Partial<DraftEntry>) => {
      setEntries((prev) => {
        const next = prev.slice();
        const touchedSlots = "slots" in patch;
        next[index] = {
          ...next[index],
          ...patch,
          ...(touchedSlots && next[index].enteredAsCustom
            ? { categoryConfirmed: false }
            : {}),
        };
        return next;
      });
      setEntryErrors((prev) => {
        if (prev.length === 0) return prev;
        const next = prev.slice();
        next[index] = {};
        return next;
      });
      setSaveError(null);
    },
    [],
  );

  const updateIdentity = useCallback((patch: Partial<Identity>) => {
    setIdentity((prev) => ({ ...prev, ...patch }));
    setIdentityErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch)) {
        delete next[
          key === "phoneInput" || key === "phoneCountry" ? "phone" : key
        ];
      }
      return next;
    });
    setSaveError(null);
  }, []);

  if (!mounted || !target) return null;

  const side: Side = target === "gives" ? "give" : "dream";

  function validate(): boolean {
    if (target === "identity") {
      const found: Errors = {};
      if (!identity.firstName.trim())
        found.firstName = "Enter your first name.";
      if (!identity.lastName.trim()) found.lastName = "Enter your last name.";
      if (!identity.email.trim()) found.email = "Enter your email.";
      else if (!EMAIL.test(identity.email.trim()))
        found.email = "That email does not look right.";

      const phone = validateRegionalPhoneNumber(
        identity.phoneInput,
        identity.phoneCountry,
      );
      if (phone.error) found.phone = phone.error;

      const link = validatePersonalLink(identity.personalLink);
      if (link.error) found.personalLink = link.error;

      setIdentityErrors(found);
      return Object.keys(found).length === 0;
    }

    const found = entries.map((entry) => {
      const result: EntryErrors = {};
      if (!entry.enteredAsCustom && !entry.category) {
        result.category = `Pick what kind of ${side === "dream" ? "ask" : "offer"} this is.`;
        return result;
      }
      const template = entry.enteredAsCustom
        ? customTemplate(side)
        : resolveTemplate(side, entry.category, entry.subTemplate);
      const missing = Object.entries(template.slots)
        .filter(
          ([name, def]) => def.required && !(entry.slots[name] ?? "").trim(),
        )
        .map(([name]) => name);
      if (missing.length > 0) result.slots = missing;
      return result;
    });

    setEntryErrors(found);
    return !found.some((f) => f.category || (f.slots && f.slots.length > 0));
  }

  function handleSave() {
    if (!validate()) {
      setSaveError("Fill every blank before saving.");
      panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    onSave(
      target === "identity"
        ? { identity }
        : target === "dreams"
          ? { dreams: entries }
          : { gives: entries },
    );
  }

  const copy = TITLES[target];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <button
        type="button"
        aria-label="Close without saving"
        onClick={onCancel}
        className="fixed inset-0 cursor-default bg-black/40 backdrop-blur-[3px]"
      />

      <div className="relative flex max-h-[92vh] w-full max-w-[860px] flex-col overflow-hidden rounded-t-xl border border-border bg-background shadow-2xl sm:max-h-[88vh] sm:rounded-xl">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-surface px-6 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              {copy.eyebrow}
            </p>
            <h2 className="mt-0.5 text-[20px] font-bold leading-tight text-heading">
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close without saving"
            className="-mr-2 -mt-1 rounded-sm p-2 text-text-dim transition hover:bg-hover hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div
          ref={panelRef}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the scroll region is focused on open so Escape and arrow keys land here
          tabIndex={0}
          className="flex-1 overflow-y-auto px-6 py-6 focus:outline-none"
        >
          {target === "identity" ? (
            <StepIdentity
              identity={identity}
              errors={identityErrors}
              onChange={updateIdentity}
              compact
            />
          ) : (
            <div className="flex flex-col gap-4">
              {entries.map((entry, index) => (
                <EntryComposer
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length list, order never changes
                  key={index}
                  side={side}
                  index={index}
                  total={entries.length}
                  draft={entry}
                  states={solidStates(entry)}
                  errors={entryErrors[index] ?? {}}
                  onChange={(patch) => updateEntry(index, patch)}
                  onStates={() => {}}
                  onFreeLine={() => {}}
                />
              ))}
            </div>
          )}
        </div>

        <footer className="shrink-0 border-t border-border bg-surface px-6 py-4">
          {saveError && (
            <p
              role="alert"
              className="mb-3 text-[13px] font-bold text-danger-fg"
            >
              {saveError}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-sm px-4 py-3 text-[15px] font-bold text-text-dim transition hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-11 items-center justify-center rounded-sm bg-primary px-6 text-[15px] font-bold text-primary-foreground transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Save changes
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.getElementById("whitelabel-scope") ?? document.body,
  );
}
