"use client";

import { Check, Pencil } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { resolveWithTimeout } from "@/lib/promise-timeout";

interface PolishReviewModalProps {
  isOpen: boolean;
  /** What the attendee typed. Shown muted so they can compare. */
  original: string;
  /** The cleaned-up version. Shown as the default pick. */
  polished: string;
  loading: boolean;
  onAccept: (text: string) => void;
  onEdit: () => void;
  onClose: () => void;
  /** "Dream" or "Give" — drives the prompt headline. */
  noun: string;
}

/**
 * Shown after an attendee drafts a Dream or Give, when the system has a
 * tidier version of what they wrote. Intentionally avoids any AI language
 * — it reads like auto-correct on a phone keyboard, not an AI assistant.
 */
export function PolishReviewModal({
  isOpen,
  original,
  polished,
  loading,
  onAccept,
  onEdit,
  onClose,
  noun,
}: PolishReviewModalProps): React.ReactElement {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Does this sound right?"
      maxWidth="max-w-md"
    >
      {loading ? (
        <div className="py-8 flex flex-col items-center justify-center gap-3">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">One sec…</p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            We tidied up your {noun} a little. Use this version, or go back and
            tweak it yourself.
          </p>

          <div className="rounded-xl border border-primary/40 bg-primary/[0.03] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-primary mb-1.5">
              Cleaner version
            </p>
            <p className="text-sm text-foreground leading-snug whitespace-pre-wrap">
              {polished}
            </p>
          </div>

          <details className="group">
            <summary className="text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors">
              See what I originally wrote
            </summary>
            <div className="mt-2 rounded-xl border border-border bg-surface-2 p-3">
              <p className="text-sm text-muted-foreground leading-snug whitespace-pre-wrap">
                {original}
              </p>
            </div>
          </details>

          <div className="flex items-center gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="flex-1 inline-flex items-center justify-center gap-1.5"
            >
              <Pencil size={13} />
              Edit mine
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onAccept(original)}
              className="flex-1"
            >
              Keep mine
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onAccept(polished)}
              className="flex-1 inline-flex items-center justify-center gap-1.5"
            >
              <Check size={13} />
              Use this
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Client-side fetch helper so step-dreams / step-gives don't duplicate it. */
export interface FetchPolishedResult {
  polished: string;
  changed: boolean;
  error?: string;
}

const POLISH_TIMEOUT_MS = 20_000;

function polishFallback(text: string, error?: string): FetchPolishedResult {
  return { polished: text, changed: false, error };
}

export async function fetchPolished(
  eventId: string,
  token: string,
  kind: "dream" | "give",
  text: string,
): Promise<FetchPolishedResult> {
  const controller = new AbortController();
  const fallback = polishFallback(
    text,
    "Polishing took too long. You can keep your original or try again.",
  );

  try {
    const result = await resolveWithTimeout(
      (async () => {
        const res = await fetch(`/api/event/${eventId}/rephrase`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, kind, text }),
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: { polished: string; changed: boolean };
        };
        if (!json.success || !json.data) {
          return polishFallback(
            text,
            "We couldn't polish this one. You can keep your original or try again.",
          );
        }
        return { polished: json.data.polished, changed: json.data.changed };
      })(),
      POLISH_TIMEOUT_MS,
      fallback,
    );

    if (result === fallback) {
      controller.abort();
    }

    return result;
  } catch {
    return polishFallback(
      text,
      "We couldn't polish this one. You can keep your original or try again.",
    );
  }
}
