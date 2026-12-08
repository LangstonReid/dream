"use client";

/**
 * A hover and focus tooltip.
 *
 * Several tables clamp their text to keep rows at 44px, so the full sentence
 * has to live somewhere. It is drawn in a portal at the top of the page and
 * placed from the trigger's position in the window, so a parent that clips
 * its children, or a trigger near the edge of the screen, cannot cut it off.
 * It flips to the other side when there is no room, and slides sideways to
 * stay inside the window.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { placeTooltip } from "@/lib/ui/tooltip-position";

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
  const [position, setPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);

  // The tooltip is drawn once out of sight so it can be measured, then placed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: label can change the tooltip's size
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;
    const rect = trigger.getBoundingClientRect();
    const placed = placeTooltip(
      {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      },
      { width: tip.offsetWidth, height: tip.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      side,
    );
    setPosition({ top: placed.top, left: placed.left });
  }, [open, label, side]);

  // A tooltip left behind while the page scrolls would point at the wrong thing.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    // The wrapper only listens; the thing being described is the child, which
    // is what carries the semantics and the focus.
    // biome-ignore lint/a11y/noStaticElementInteractions: hover wrapper around an already-labelled child
    <span
      ref={triggerRef}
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
      {open &&
        createPortal(
          <span
            ref={tipRef}
            id={id}
            role="tooltip"
            style={{
              position: "fixed",
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              visibility: position ? "visible" : "hidden",
              maxWidth: "min(280px, calc(100vw - 16px))",
            }}
            className="pointer-events-none z-[1000] w-max rounded-sm border border-border bg-heading px-2.5 py-1.5 text-left text-xs font-medium leading-snug text-white shadow-lg"
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  );
}
