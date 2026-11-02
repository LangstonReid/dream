/**
 * The line that says whose room this is: the organizer's logo (or ours when
 * they have none), then "Joining" and the event's name.
 *
 * One component for the real onboarding pages and for the setup editor's
 * preview, so what an organizer sees on the right is the header attendees get.
 */

import { eventTitle } from "@/lib/organizer/event-title";

export function EventIdentity({
  eventName,
  subname,
  logoUrl,
  compact = false,
}: {
  eventName: string;
  subname?: string | null;
  logoUrl?: string | null;
  /** The editor's phone-sized preview: smaller type, tighter gaps. */
  compact?: boolean;
}): React.ReactElement {
  const mark = compact ? "h-8 w-8" : "h-10 w-10";
  const wordmark = compact ? "h-6" : "h-8";
  return (
    <div className={`flex min-w-0 items-center ${compact ? "gap-2" : "gap-3"}`}>
      {logoUrl ? (
        <div
          aria-hidden="true"
          className={`${mark} shrink-0 rounded-sm bg-contain bg-center bg-no-repeat`}
          style={{ backgroundImage: `url(${logoUrl})` }}
        />
      ) : (
        <>
          {/* biome-ignore lint/performance/noImgElement: local brand asset, swaps with theme */}
          <img
            src="/brand/wordmark/logo-dark.svg"
            alt="Dream"
            className={`${wordmark} w-auto shrink-0 dark:hidden`}
          />
          {/* biome-ignore lint/performance/noImgElement: local brand asset, swaps with theme */}
          <img
            src="/brand/wordmark/logo-light.svg"
            alt="Dream"
            className={`hidden ${wordmark} w-auto shrink-0 dark:block`}
          />
        </>
      )}
      <div
        className={`min-w-0 border-l border-border ${compact ? "pl-2" : "pl-3"}`}
      >
        <p
          className={`font-bold uppercase tracking-[0.18em] text-primary ${compact ? "text-[9px]" : "text-[11px]"}`}
        >
          Joining
        </p>
        <p
          className={`truncate font-bold leading-tight text-foreground ${compact ? "text-[12px]" : "text-[15px]"}`}
        >
          {eventTitle(eventName, subname)}
        </p>
      </div>
    </div>
  );
}

/** The thin strip of steps, or a single word on the welcome page. */
export function StepBar({
  step,
  totalSteps,
  barLabel,
  compact = false,
}: {
  step: number;
  totalSteps: number;
  barLabel?: string;
  compact?: boolean;
}): React.ReactElement {
  const pad = compact ? "px-4 pb-2" : "px-5 pb-3 sm:px-8";
  if (barLabel) {
    return (
      <p
        className={`${pad} font-bold uppercase tracking-[0.2em] text-text-faint ${compact ? "text-[9px]" : "text-[11px]"}`}
      >
        {barLabel}
      </p>
    );
  }
  return (
    <div
      className={`flex gap-1 ${pad}`}
      role="progressbar"
      aria-valuenow={step}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-label={`Step ${step} of ${totalSteps}`}
    >
      {Array.from({ length: totalSteps }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length progress strip
          key={i}
          className={`h-1 flex-1 rounded-pill transition-colors ${
            i < step ? "bg-primary" : "bg-border"
          }`}
        />
      ))}
    </div>
  );
}
