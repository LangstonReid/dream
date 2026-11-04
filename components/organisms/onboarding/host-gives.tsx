"use client";

/**
 * The organizer's own example offers, shown above Give 1.
 *
 * A few lines in the host's voice are the easiest way to start a Give: the
 * attendee sees what a good one looks like for this room and taps to begin
 * with it. Using one drops its words into the entry as the attendee's own
 * sentence, ready to edit. Nothing is submitted.
 */

import { ArrowRight, Sparkles } from "lucide-react";

import { track } from "@/lib/onboarding/analytics";
import { chipForCategory } from "@/lib/onboarding/chip-tree";
import { HOST_GIVES } from "@/lib/onboarding/strings";
import type { SuggestedGive } from "@/lib/organizer/suggested-gives";

export function HostGives({
  gives,
  hostName,
  eventId,
  onUse,
  onHide,
}: {
  gives: SuggestedGive[];
  hostName: string | null;
  eventId: string;
  onUse: (give: SuggestedGive) => void;
  onHide: () => void;
}): React.ReactElement | null {
  if (gives.length === 0) return null;

  return (
    <section
      aria-label={HOST_GIVES.listLabel}
      className="ob-rise ob-rise-1 mb-6 overflow-hidden rounded-lg border border-accent-bd bg-accent-bg"
    >
      <header className="flex items-start gap-3 px-4 pt-4">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <Sparkles size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
            {HOST_GIVES.label(hostName)}
          </p>
          <p className="mt-0.5 text-[13px] text-text-dim">{HOST_GIVES.lede}</p>
        </div>
        <button
          type="button"
          onClick={onHide}
          className="shrink-0 text-[13px] text-text-dim underline-offset-4 transition hover:text-foreground hover:underline"
        >
          {HOST_GIVES.hide}
        </button>
      </header>

      <ul className="flex flex-col gap-2.5 p-4">
        {gives.map((give, index) => {
          const label = chipForCategory("give", give.category)?.label ?? null;
          return (
            <li
              key={`${give.category}-${give.text}`}
              className={`ob-rise ob-rise-${Math.min(index + 2, 4)}`}
            >
              <button
                type="button"
                onClick={() => {
                  track("onboarding.give_suggestion", eventId, {
                    source: "host",
                    accepted: true,
                  });
                  onUse(give);
                }}
                className="group flex w-full items-center gap-4 rounded-md border border-border bg-surface px-4 py-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-bg text-[13px] font-bold tabular-nums text-accent"
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  {label ? (
                    <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-text-faint">
                      {label}
                    </span>
                  ) : null}
                  <span className="mt-0.5 block text-[15px] leading-snug text-foreground">
                    {give.text}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary">
                  {HOST_GIVES.use}
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
