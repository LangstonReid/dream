"use client";

/**
 * A click-to-open popover anchored under its trigger.
 *
 * Closes on an outside press or Escape. Used for row action menus and to
 * collapse filter groups that would otherwise cost a full row of vertical
 * space.
 */

import { useEffect, useRef, useState } from "react";

export function Popover({
  trigger,
  children,
  align = "left",
  width = 280,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (props: { close: () => void }) => React.ReactNode;
  align?: "left" | "right";
  width?: number;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <div
          style={{ width }}
          className={[
            "absolute top-full z-40 mt-2 rounded-lg border border-border bg-surface p-4 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-150",
            align === "right" ? "right-0" : "left-0",
          ].join(" ")}
        >
          {children({ close: () => setOpen(false) })}
        </div>
      )}
    </div>
  );
}
