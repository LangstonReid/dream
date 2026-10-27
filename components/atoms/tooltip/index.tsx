"use client";

/**
 * A hover and focus tooltip.
 *
 * Several tables clamp their text to keep rows at 44px, so the full sentence
 * has to live somewhere. Rendered in place rather than in a portal: these are
 * short, and the tables scroll with the page.
 */

import { useId, useState } from "react";

export function Tooltip({
  label,
  children,
  side = "top",
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom";
  className?: string;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    // The wrapper only listens; the thing being described is the child, which
    // is what carries the semantics and the focus.
    // biome-ignore lint/a11y/noStaticElementInteractions: hover wrapper around an already-labelled child
    <span
      className={`relative inline-flex ${className ?? ""}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span
        aria-describedby={open ? id : undefined}
        className="block min-w-0 max-w-full"
      >
        {children}
      </span>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={[
            "pointer-events-none absolute left-1/2 z-50 w-max max-w-[280px] -translate-x-1/2 rounded-sm border border-border bg-heading px-2.5 py-1.5 text-left text-xs font-medium leading-snug text-white shadow-lg",
            side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
          ].join(" ")}
        >
          {label}
        </span>
      )}
    </span>
  );
}
