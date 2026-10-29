"use client";

/**
 * Chrome around every onboarding step: event header, theme toggle, and the
 * progress strip. Steps render into `children` and own nothing above the fold.
 */

import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { EventIdentity, StepBar } from "./header";

export function OnboardingShell({
  eventName,
  subname,
  logoUrl,
  step,
  totalSteps,
  /** Replaces the progress strip with a single word. Used by the welcome page. */
  barLabel,
  /** The theme control is an organizer affordance; guests never see it. */
  organizerPreview = false,
  /** Welcome page: exactly one viewport tall, no page scroll on desktop. */
  fullHeight = false,
  children,
}: {
  eventName: string;
  /** The organizer's optional sub-name, shown after the name. */
  subname?: string | null;
  logoUrl?: string | null;
  step: number;
  totalSteps: number;
  barLabel?: string;
  organizerPreview?: boolean;
  fullHeight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={[
        "bg-background text-foreground",
        // Pinned to exactly one viewport only from 900px up. Below that the
        // brief calls for a normal scrolling column, so the height lock and
        // the sticky header both come off.
        fullHeight
          ? "flex min-h-screen flex-col min-[900px]:h-screen min-[900px]:overflow-hidden"
          : "min-h-screen",
      ].join(" ")}
    >
      <header
        className={[
          "z-40 shrink-0 border-b border-border bg-surface/95 backdrop-blur",
          fullHeight ? "min-[900px]:sticky min-[900px]:top-0" : "sticky top-0",
        ].join(" ")}
      >
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <EventIdentity
            eventName={eventName}
            subname={subname}
            logoUrl={logoUrl}
          />

          {organizerPreview && <ThemeToggle />}
        </div>

        <StepBar step={step} totalSteps={totalSteps} barLabel={barLabel} />
      </header>

      {fullHeight ? (
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      ) : (
        <main className="mx-auto w-full max-w-[1180px] px-5 py-10 sm:px-8 sm:py-14">
          {children}
        </main>
      )}
    </div>
  );
}
