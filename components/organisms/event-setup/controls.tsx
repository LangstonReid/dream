"use client";

/**
 * The field primitives every setup section is built from.
 *
 * Two rules are enforced here rather than in each section, so no field can
 * forget them: every editable field shows its default as placeholder and can
 * return to it in one tap, and every locked field explains itself instead of
 * simply being greyed out. Locked is not hidden; hidden breeds support tickets.
 */

import { Lock, RotateCcw } from "lucide-react";
import { useId } from "react";

import { Tooltip } from "@/components/atoms/tooltip";

export function Group({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="mb-7">
      <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-text-faint">
        {label}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  helper,
  htmlFor,
  /** Shown only when the value differs from the shipped default. */
  onReset,
  defaultLabel,
  children,
  counter,
}: {
  label: string;
  helper?: string;
  htmlFor?: string;
  onReset?: (() => void) | null;
  defaultLabel?: string;
  children: React.ReactNode;
  counter?: { length: number; max: number };
}): React.ReactElement {
  const over = counter ? counter.length > counter.max : false;
  const warm = counter ? counter.length >= counter.max * 0.8 : false;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[12px] font-semibold text-foreground"
        >
          {label}
        </label>
        <span className="flex items-center gap-2">
          {counter && (
            <span
              className={[
                "text-[11px] tabular-nums",
                over
                  ? "font-semibold text-danger-fg"
                  : warm
                    ? "text-warning-fg"
                    : "text-text-faint",
              ].join(" ")}
            >
              {counter.length}/{counter.max}
            </span>
          )}
          {onReset && (
            <Tooltip
              label={
                defaultLabel
                  ? `Default: ${defaultLabel}`
                  : "Back to the default"
              }
            >
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary underline-offset-4 hover:underline"
              >
                <RotateCcw size={10} />
                Reset
              </button>
            </Tooltip>
          )}
        </span>
      </div>
      {children}
      {helper && (
        <p className="mt-1 text-[12px] leading-snug text-text-faint">
          {helper}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "w-full rounded-sm border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-text-faint transition focus:border-primary focus:outline-none";

/**
 * A text field that treats blank as "use the default".
 *
 * The default is the placeholder, so an empty box is never a blank screen in
 * the preview: the organizer sees exactly what an attendee would.
 */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  helper,
  max,
  multiline,
  rows = 3,
  onFocus,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  /** The shipped default. */
  placeholder: string;
  helper?: string;
  max?: number;
  multiline?: boolean;
  rows?: number;
  onFocus?: () => void;
}): React.ReactElement {
  const id = useId();
  const current = value ?? "";
  const dirty = current.trim().length > 0;

  const commit = (next: string) => {
    // Caps stop input rather than raising an error: nobody should meet a red
    // box for being enthusiastic.
    const clipped = max ? next.slice(0, max) : next;
    onChange(clipped.trim().length === 0 ? null : clipped);
  };

  return (
    <Field
      label={label}
      helper={helper}
      htmlFor={id}
      onReset={dirty ? () => onChange(null) : null}
      defaultLabel={placeholder}
      counter={max ? { length: current.length, max } : undefined}
    >
      {multiline ? (
        <textarea
          id={id}
          rows={rows}
          value={current}
          placeholder={placeholder}
          onFocus={onFocus}
          onChange={(e) => commit(e.target.value)}
          className={inputClass}
        />
      ) : (
        <input
          id={id}
          value={current}
          placeholder={placeholder}
          onFocus={onFocus}
          onChange={(e) => commit(e.target.value)}
          className={inputClass}
        />
      )}
    </Field>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  helper,
  onFocus,
}: {
  label?: string;
  value: T;
  options: Array<{ id: T; label: string; note?: string }>;
  onChange: (value: T) => void;
  helper?: string;
  onFocus?: () => void;
}): React.ReactElement {
  const body = (
    <>
      <div className="inline-flex w-full rounded-sm border border-border bg-surface-2 p-0.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            onFocus={onFocus}
            onClick={() => onChange(option.id)}
            aria-pressed={value === option.id}
            className={[
              "flex-1 rounded-[3px] px-2 py-1.5 text-[12px] font-semibold transition-colors",
              value === option.id
                ? "bg-surface text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>
      {options.some((o) => o.note) && (
        <p className="mt-1.5 text-[12px] leading-snug text-text-faint">
          {options.find((o) => o.id === value)?.note}
        </p>
      )}
    </>
  );

  return label ? (
    <Field label={label} helper={helper}>
      {body}
    </Field>
  ) : (
    <div>{body}</div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  helper,
  onFocus,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  helper?: string;
  onFocus?: () => void;
}): React.ReactElement {
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <span className="text-[13px] leading-snug text-foreground">
          {label}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onFocus={onFocus}
          onClick={() => onChange(!checked)}
          className={[
            "relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors",
            checked ? "bg-primary" : "bg-surface-3",
          ].join(" ")}
        >
          <span
            className={[
              "absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
              checked ? "translate-x-[18px]" : "translate-x-0.5",
            ].join(" ")}
          />
        </button>
      </div>
      {helper && (
        <p className="mt-1 text-[12px] leading-snug text-text-faint">
          {helper}
        </p>
      )}
    </div>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  helper,
  onFocus,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  helper?: string;
  onFocus?: () => void;
}): React.ReactElement {
  return (
    <Field label={label} helper={helper}>
      <div className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface p-0.5">
        <button
          type="button"
          onFocus={onFocus}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="h-7 w-7 rounded-[3px] text-[15px] font-bold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
        >
          &minus;
        </button>
        <span className="w-8 text-center text-[14px] font-bold tabular-nums text-foreground">
          {value}
        </span>
        <button
          type="button"
          onFocus={onFocus}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="h-7 w-7 rounded-[3px] text-[15px] font-bold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
        >
          +
        </button>
      </div>
    </Field>
  );
}

/**
 * A field the organizer cannot change, shown rather than hidden.
 *
 * The reason is the whole point: an organizer who cannot find the trust line
 * writes a support ticket, and an organizer who can see it and read why it is
 * fixed does not.
 */
export function Locked({
  label,
  value,
  reason,
}: {
  label: string;
  value: string;
  reason: string;
}): React.ReactElement {
  return (
    <div>
      <p className="mb-1 text-[12px] font-semibold text-foreground">{label}</p>
      <Tooltip label={reason} className="block w-full">
        <div className="flex w-full cursor-not-allowed items-start justify-between gap-2 rounded-sm border border-border bg-surface-2 px-3 py-2 text-left">
          <span className="text-[13px] leading-snug text-text-faint">
            {value}
          </span>
          <Lock size={12} className="mt-0.5 shrink-0 text-text-faint" />
        </div>
      </Tooltip>
    </div>
  );
}

/** A Tier 2 affordance: present, disabled, and honest about it. */
export function SoonRow({
  label,
  helper,
}: {
  label: string;
  helper?: string;
}): React.ReactElement {
  return (
    <div className="flex items-start justify-between gap-3 rounded-sm border border-dashed border-border px-3 py-2.5">
      <span>
        <span className="text-[13px] font-medium text-text-faint">{label}</span>
        {helper && (
          <span className="mt-0.5 block text-[12px] leading-snug text-text-faint">
            {helper}
          </span>
        )}
      </span>
      <span className="shrink-0 rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        Soon
      </span>
    </div>
  );
}

/** Inserts a token into a text field without the organizer typing braces. */
export function TokenRow({
  tokens,
  onInsert,
}: {
  tokens: string[];
  onInsert: (token: string) => void;
}): React.ReactElement {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {tokens.map((token) => (
        <button
          key={token}
          type="button"
          onClick={() => onInsert(`{${token}}`)}
          className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
        >
          {`{${token}}`}
        </button>
      ))}
    </div>
  );
}
