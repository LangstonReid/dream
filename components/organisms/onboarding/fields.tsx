"use client";

/**
 * Form primitives for onboarding.
 *
 * Deliberately plain: one wrapper that renders a label, a control and an error
 * line, plus the shared input classes. Restyle here and every step follows.
 */

import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-sm border border-border bg-background px-3.5 py-3 text-base text-foreground transition placeholder:text-text-faint sm:text-[15px] focus:border-primary focus:outline-none";

export const inputErrorClass = "border-danger-fg focus:border-danger-fg";

export function Field({
  label,
  labelSuffix,
  htmlFor,
  error,
  hint,
  required = true,
  children,
}: {
  label: string;
  /** Examples that belong on the label line, set quieter than the label. */
  labelSuffix?: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="flex items-baseline gap-2 text-[13px] font-bold text-foreground"
      >
        {label}
        {labelSuffix && (
          <span className="font-normal text-text-faint">{labelSuffix}</span>
        )}
        {!required && (
          <span className="text-[12px] font-normal text-text-faint">
            optional
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[13px] leading-5 text-danger-fg">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] leading-5 text-text-faint">{hint}</p>
      ) : null}
    </div>
  );
}

/** The step heading block: eyebrow, title, and a line of context. */
export function StepHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  /** Rich, so a single word can be emphasised without shouting in caps. */
  title: ReactNode;
  subtitle: string;
}) {
  return (
    <header className="mb-8">
      <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.18em] text-accent">
        {eyebrow}
      </p>
      <h2 className="mb-3 text-[30px] font-bold leading-[1.15] tracking-tight text-heading sm:text-[36px]">
        {title}
      </h2>
      {subtitle && (
        <p className="max-w-[560px] text-[16px] leading-[1.65] text-text-dim">
          {subtitle}
        </p>
      )}
    </header>
  );
}

/** Sticky footer holding Back / Continue. */
export function StepFooter({
  onBack,
  onNext,
  nextLabel = "Continue",
  busy = false,
  error,
  secondary,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
  error?: string | null;
  /** The quiet way out, e.g. "Finish with what I have." */
  secondary?: { label: string; onClick: () => void };
}) {
  return (
    <div className="mt-10 border-t border-border pt-6">
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-sm border border-danger-fg/30 bg-danger-fg/5 px-4 py-3 text-[14px] text-danger-fg"
        >
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="rounded-sm px-4 py-3 text-[15px] font-bold text-text-dim transition hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Back
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={onNext}
          disabled={busy}
          className="inline-flex min-h-12 items-center justify-center rounded-sm bg-primary px-8 text-[16px] font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {busy ? "Working…" : nextLabel}
        </button>
      </div>

      {secondary && (
        <div className="mt-4 text-right">
          <button
            type="button"
            onClick={secondary.onClick}
            className="text-[13px] text-text-dim underline underline-offset-4 transition hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {secondary.label}
          </button>
          <p className="mt-1 text-[12px] leading-5 text-text-faint">
            One sharp dream beats three vague ones. You can add more later from
            your profile.
          </p>
        </div>
      )}
    </div>
  );
}
