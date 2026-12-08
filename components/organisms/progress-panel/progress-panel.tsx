"use client";

import { CheckCircle2, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

function readDismissed(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * What a sliding progress panel needs besides its content: whether it is
 * mounted in the browser, the time (so a finished item can leave on its own),
 * and whether this item was hidden. Hiding is remembered per item, so a new job
 * or run shows again, and it never stops the work behind the panel.
 */
export function usePanelDismissal(
  storageKey: string,
  itemId: string | undefined,
) {
  const [mounted, setMounted] = useState(false);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setMounted(true);
    setDismissedId(readDismissed(storageKey));
  }, [storageKey]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  function dismiss() {
    if (!itemId) return;
    setDismissedId(itemId);
    try {
      window.localStorage.setItem(storageKey, itemId);
    } catch {
      // Hiding for this visit is enough when storage is unavailable.
    }
  }

  return {
    mounted,
    now,
    dismissed: itemId !== undefined && itemId === dismissedId,
    dismiss,
  };
}

export interface PanelLine {
  text: string;
  /** Shown in the warning colour. */
  warn?: boolean;
}

/**
 * The sliding panel itself: a title, a progress bar and some lines of text,
 * in the bottom right. It is rendered at the end of the page so a transformed
 * parent, such as a modal, cannot move it.
 */
export function ProgressPanel({
  visible,
  active,
  title,
  percent,
  lines,
  dismissLabel,
  onDismiss,
}: {
  visible: boolean;
  active: boolean;
  title: string;
  percent: number;
  lines: PanelLine[];
  dismissLabel: string;
  onDismiss: () => void;
}): React.ReactElement {
  return createPortal(
    <aside
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      className={`fixed bottom-6 right-6 z-[60] w-[min(360px,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-4 shadow-lg transition-transform duration-300 motion-reduce:transition-none ${
        visible ? "translate-x-0" : "pointer-events-none translate-x-[120%]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {active ? (
            <Loader2
              size={16}
              className="text-primary motion-safe:animate-spin"
            />
          ) : (
            <CheckCircle2 size={16} className="text-primary" />
          )}
          <h2 className="text-[14px] font-bold text-heading">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
        >
          <X size={14} />
        </button>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>

      {lines.map((line) => (
        <p
          key={line.text}
          className={`mt-1 text-[12px] ${line.warn ? "text-destructive" : "text-muted-foreground"}`}
        >
          {line.text}
        </p>
      ))}
    </aside>,
    document.body,
  );
}
