"use client";

/**
 * The screen after Finish.
 *
 * The confetti does the celebrating; the card itself stays composed and
 * centred, and its three elements arrive on the same beat as the bursts
 * behind them.
 *
 * Copy and celebration style both come from the event's setup, so the organizer
 * can make this sound like their room, or turn the fireworks down to a pulse.
 */

import { ConfettiFireworks } from "@/components/atoms/celebration";
import {
  COMPLETION_DREAM_LINE,
  completionStrings,
} from "@/lib/onboarding/strings";
import type {
  CelebrationStyle,
  SetupWords,
} from "@/lib/organizer/setup-defaults";

export function Success({
  firstName,
  onContinue,
  words,
  tokens,
  celebration = "full",
  primary,
  secondary,
  /** Bumped by the preview's replay button to re-run the animation. */
  replayKey = 0,
  embedded = false,
  ctaOverride,
  busy = false,
  hideCta = false,
}: {
  firstName: string;
  onContinue: () => void;
  words?: SetupWords;
  tokens?: Record<string, string>;
  celebration?: CelebrationStyle;
  primary?: string;
  secondary?: string;
  replayKey?: number;
  embedded?: boolean;
  /** Replaces the organizer's label when the next step differs (public join). */
  ctaOverride?: string;
  busy?: boolean;
  /** The organizer chose no destination, so there is nothing to continue to. */
  hideCta?: boolean;
}) {
  const copy = completionStrings({ firstName, words, tokens });

  return (
    <>
      {celebration === "full" && (
        <ConfettiFireworks
          key={replayKey}
          primary={primary}
          secondary={secondary}
          scoped={embedded}
        />
      )}

      <div
        // Remounts on replay and on a style change, so the rise and the quiet
        // pulse run again instead of having played once and finished.
        key={`${celebration}-${replayKey}`}
        className={
          embedded
            ? "mx-auto max-w-[560px] px-5 py-6 text-center"
            : "mx-auto max-w-[560px] py-8 text-center"
        }
      >
        <span
          className={[
            "ob-rise ob-rise-1 relative mx-auto mb-6 flex items-center justify-center rounded-full bg-primary/10 text-primary",
            embedded ? "h-12 w-12 text-[20px]" : "h-14 w-14 text-[24px]",
          ].join(" ")}
        >
          {/* Quiet is the whole celebration on this variant: one soft ring
              behind the check rather than a canvas full of paper. It is its
              own element because the rise already owns this one's animation. */}
          {celebration === "quiet" && (
            <span
              aria-hidden="true"
              className="ob-pulse-ring absolute inset-0 rounded-full"
            />
          )}
          ✓
        </span>

        <h2
          className={[
            "ob-rise ob-rise-2 mb-3 font-bold leading-tight tracking-tight text-heading",
            embedded ? "text-[22px]" : "text-[32px]",
          ].join(" ")}
        >
          {copy.headline}
        </h2>

        <p
          className={[
            "ob-rise ob-rise-3 mb-8 leading-[1.65] text-text-dim",
            embedded ? "text-[13px]" : "text-[16px]",
          ].join(" ")}
        >
          {copy.body}
        </p>
        <p
          className={[
            "ob-rise ob-rise-3 -mt-5 mb-8 text-text-faint",
            embedded ? "text-[11px]" : "text-[13px]",
          ].join(" ")}
        >
          {COMPLETION_DREAM_LINE}
        </p>

        {!hideCta && (
          <button
            type="button"
            onClick={onContinue}
            disabled={busy}
            className={[
              "ob-rise ob-rise-4 inline-flex items-center justify-center rounded-sm bg-primary font-bold text-primary-foreground transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              embedded
                ? "min-h-10 px-5 text-[13px]"
                : "min-h-12 px-8 text-[16px]",
            ].join(" ")}
          >
            {ctaOverride ?? copy.cta}
          </button>
        )}
      </div>
    </>
  );
}
