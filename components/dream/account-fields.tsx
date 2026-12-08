"use client";

/**
 * Inputs and buttons for the account screens, with the same props as the
 * `Dream*` primitives Home uses, in the account look: sentence-case labels,
 * 4px corners and a bold, pressable primary button.
 */

import { forwardRef } from "react";

import {
  fieldClass,
  ghostButton,
  primaryButton,
  textLink,
} from "./account-shell";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "quiet";
  loading?: boolean;
};

export const AccountButton = forwardRef<HTMLButtonElement, ButtonProps>(
  function AccountButton(
    { variant = "primary", loading, className, children, disabled, ...rest },
    ref,
  ) {
    return (
      <button
        ref={ref}
        className={[
          variant === "primary"
            ? primaryButton
            : variant === "ghost"
              ? ghostButton
              : `${textLink} text-[14px]`,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        disabled={disabled || loading}
        {...rest}
      >
        {loading ? (
          <span
            aria-hidden="true"
            className="home-breathe inline-block size-2 rounded-full bg-current"
          />
        ) : (
          children
        )}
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

export const AccountInput = forwardRef<HTMLInputElement, InputProps>(
  function AccountInput(
    { label, error, hint, trailing, id, className, ...rest },
    ref,
  ) {
    const inputId = id ?? `f-${label.toLowerCase().replace(/\W+/g, "-")}`;
    return (
      <div className={className}>
        <label
          htmlFor={inputId}
          className="mb-2 block text-[13px] font-semibold text-foreground"
        >
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${inputId}-err` : undefined}
            className={`${fieldClass} ${trailing ? "pr-16" : ""} ${error ? "border-danger-fg" : ""}`}
            {...rest}
          />
          {trailing ? (
            <div className="absolute inset-y-0 right-3 flex items-center">
              {trailing}
            </div>
          ) : null}
        </div>
        {error ? (
          <p
            id={`${inputId}-err`}
            role="alert"
            className="mt-2 text-[13px] font-medium text-danger-fg"
          >
            {error}
          </p>
        ) : hint ? (
          <p className="mt-2 text-[13px] text-text-faint">{hint}</p>
        ) : null}
      </div>
    );
  },
);
