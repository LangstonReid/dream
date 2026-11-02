"use client";

/** Small building blocks shared by the account sections. */

export function Card({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="rounded-lg border border-border bg-surface p-6">
      <h2 className="text-base font-bold text-heading">{title}</h2>
      {description && (
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const LABEL =
  "text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint";
const CONTROL =
  "mt-1 w-full rounded-sm border border-border bg-background px-3 py-2 text-[14px] text-foreground transition focus:border-primary focus:outline-none disabled:opacity-60";

export function Field({
  label,
  value,
  onChange,
  note,
  type = "text",
  maxLength,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  note?: string;
  type?: "text" | "email" | "password" | "tel" | "url";
  maxLength?: number;
  autoComplete?: string;
}): React.ReactElement {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input
        type={type}
        value={value}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL}
      />
      {note && (
        <span className="mt-1 block text-[12px] text-text-faint">{note}</span>
      )}
    </label>
  );
}

/** A value the organizer can see but not change. */
export function ReadOnlyField({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}): React.ReactElement {
  return (
    <div className="block">
      <span className={LABEL}>{label}</span>
      <p
        className={`${CONTROL} cursor-default bg-surface-2 text-muted-foreground`}
      >
        {value || "-"}
      </p>
      {note && (
        <span className="mt-1 block text-[12px] text-text-faint">{note}</span>
      )}
    </div>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  note,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  note?: string;
  maxLength: number;
}): React.ReactElement {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <textarea
        value={value}
        rows={3}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={`${CONTROL} resize-y`}
      />
      {note && (
        <span className="mt-1 block text-[12px] text-text-faint">{note}</span>
      )}
    </label>
  );
}

/** A form-level message under a button: an error in red, anything else muted. */
export function FormMessage({
  message,
  tone = "error",
}: {
  message: string | null;
  tone?: "error" | "info";
}): React.ReactElement | null {
  if (!message) return null;
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`mt-3 text-[13px] ${tone === "error" ? "text-danger-fg" : "text-muted-foreground"}`}
    >
      {message}
    </p>
  );
}
