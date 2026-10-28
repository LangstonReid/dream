"use client";

import { DreamHarp } from "@/components/dream/dream-harp";
import { welcomeStrings } from "@/lib/onboarding/strings";
import type { SetupWords } from "@/lib/organizer/setup-defaults";

/**
 * The "You're invited" page. Copy left, the Dream Harp right. White-labeled
 * through the surrounding WhitelabelScope (accent colour drives the button);
 * the harp itself is Dream's signature and keeps its own palette.
 * Spec: dream-harp-build-brief.md.
 */
export function WelcomeStep({
  eventName,
  organizerName,
  onJoin,
  words,
  tokens,
  minutes,
}: {
  eventName: string;
  organizerName?: string | null;
  onJoin: () => void;
  /** The organizer's published wording. Omitted means the shipped copy. */
  words?: SetupWords;
  tokens?: Record<string, string>;
  minutes?: number;
}): React.ReactElement {
  const copy = welcomeStrings({ eventName, words, tokens, minutes });
  return (
    <div className="grid items-center gap-10 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-6">
      <section className="max-w-[460px]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Invitation
        </p>
        <h1 className="mt-4 text-[clamp(40px,5vw,68px)] font-bold leading-[1] tracking-[-0.01em] text-heading">
          {copy.headlineLead}
          <em
            className={`font-normal text-primary ${copy.headlineItalic ? "italic" : "not-italic"}`}
          >
            {copy.headlineEmphasis}
          </em>
          {copy.headlineTail}
        </h1>
        <p className="mt-7 text-[18px] leading-[1.5] text-text-dim">
          {copy.ledeOneBefore}
          <b className="font-semibold text-foreground">
            {copy.ledeOneEventName}
          </b>
          {copy.ledeOneAfter}{" "}
          <b className="font-semibold text-foreground">{copy.ledeTwo}</b>
        </p>
        <div className="mt-8 flex items-center gap-6">
          <button
            type="button"
            onClick={onJoin}
            className="rounded-md bg-primary px-8 py-4 text-[17px] font-semibold text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary"
          >
            {copy.cta} <span aria-hidden="true">→</span>
          </button>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {copy.ctaMeta}
          </span>
        </div>
        <p className="mt-9 max-w-[380px] text-[13px] leading-[1.6] text-muted-foreground">
          Nothing you enter is public. Your contact details are shared only
          after you and another guest both accept a match.
          {organizerName
            ? ` Made for the guests of ${eventName} by ${organizerName}.`
            : ""}
        </p>
      </section>
      <div className="mx-auto w-full max-w-[min(760px,calc(100vh-260px))] lg:justify-self-end">
        <DreamHarp />
      </div>
    </div>
  );
}
