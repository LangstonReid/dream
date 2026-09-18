"use client";

import Link from "next/link";
import { forwardRef } from "react";

/** Wordmark: "dream" in Bodoni with the maker-teal star. */
export function Wordmark({
  href = "/home",
  size = 26,
}: {
  href?: string;
  size?: number;
}): React.ReactElement {
  return (
    <Link
      href={href}
      className="font-display inline-flex items-start leading-none text-foreground no-underline"
      style={{ fontSize: size, letterSpacing: "-0.01em" }}
    >
      dream
      <span
        aria-hidden="true"
        className="not-italic"
        style={{ color: "var(--role-maker)", fontSize: size * 0.55 }}
      >
        ✦
      </span>
    </Link>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "quiet";
  loading?: boolean;
};

export const DreamButton = forwardRef<HTMLButtonElement, ButtonProps>(
  function DreamButton(
    { variant = "primary", loading, className, children, disabled, ...rest },
    ref,
  ) {
    const base =
      "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold transition-[background-color,transform] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60";
    const look =
      variant === "primary"
        ? "bg-primary text-white hover:bg-[var(--theme-deep)]"
        : variant === "ghost"
          ? "border border-border-strong bg-transparent text-foreground hover:bg-hover"
          : "bg-transparent px-2 py-1 text-[14px] font-medium text-primary underline-offset-4 hover:underline";
    return (
      <button
        ref={ref}
        className={[base, look, className].filter(Boolean).join(" ")}
        disabled={disabled || loading}
        {...rest}
      >
        {loading ? (
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 animate-pulse rounded-full bg-current"
          />
        ) : null}
        {children}
      </button>
    );
  },
);

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
  hint?: string | null;
  trailing?: React.ReactNode;
};

export const DreamInput = forwardRef<HTMLInputElement, InputProps>(
  function DreamInput(
    { label, error, hint, trailing, id, className, ...rest },
    ref,
  ) {
    const inputId = id ?? `f-${label.toLowerCase().replace(/\W+/g, "-")}`;
    return (
      <div className={["flex flex-col gap-1.5", className].join(" ")}>
        <label htmlFor={inputId} className="dream-label">
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${inputId}-err` : undefined}
            className={[
              "w-full border bg-surface px-3.5 py-3 text-[16px] text-foreground outline-none transition-colors placeholder:text-text-faint focus:border-primary focus:ring-2 focus:ring-primary/20",
              error ? "border-[#a94840]" : "border-border-strong",
              trailing ? "pr-16" : "",
            ].join(" ")}
            {...rest}
          />
          {trailing ? (
            <div className="absolute inset-y-0 right-2 flex items-center">
              {trailing}
            </div>
          ) : null}
        </div>
        {error ? (
          <p id={`${inputId}-err`} className="text-[13px] text-[#a94840]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[13px] text-text-faint">{hint}</p>
        ) : null}
      </div>
    );
  },
);

/** Two-column account layout: copy and form left, the harp right. */
export function AccountSplit({
  children,
  aside,
}: {
  children: React.ReactNode;
  aside?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <Wordmark href="/" />
        <Link
          href="/start"
          className="text-[13px] font-semibold text-text-dim no-underline hover:text-foreground"
        >
          Start a pilot
        </Link>
      </header>
      <main className="grid flex-1 items-center gap-10 px-6 pb-16 sm:px-10 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-16 lg:px-20">
        <section className="w-full max-w-[400px]">{children}</section>
        <aside className="hidden lg:block">{aside}</aside>
      </main>
    </div>
  );
}

/** Section label in the harp legend voice. */
export function SectionLabel({
  children,
  right,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <h2 className="dream-label">{children}</h2>
      {right}
    </div>
  );
}
