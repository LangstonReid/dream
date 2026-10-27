"use client";

/**
 * Light, dark, or the device's own: a three-way pill with a thumb that
 * slides to the choice. The new theme spreads out from the button pressed as
 * a growing circle where the browser can do it; elsewhere it simply swaps.
 */

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { account } from "@/lib/copy/account";
import { type ThemePref, useThemePref } from "./dream-scope";

const T = account.theme;

const OPTIONS: Array<{
  value: ThemePref;
  label: string;
  Icon: typeof Sun;
  motion: string;
}> = [
  { value: "light", label: T.light, Icon: Sun, motion: "theme-icon-sun" },
  { value: "dark", label: T.dark, Icon: Moon, motion: "theme-icon-moon" },
  {
    value: "device",
    label: T.device,
    Icon: Monitor,
    motion: "theme-icon-device",
  },
];

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

export function ThemeSwitch({
  withLabels = false,
  className = "",
}: {
  /** Show the words beside the icons (Account); icons alone elsewhere. */
  withLabels?: boolean;
  className?: string;
}): React.ReactElement {
  const [pref, setPref] = useThemePref();
  const [mounted, setMounted] = useState(false);
  const [bumped, setBumped] = useState<ThemePref | null>(null);
  useEffect(() => setMounted(true), []);

  // Before mount the stored choice is unknown; no thumb, nothing pressed.
  const current = mounted ? pref : null;
  const index = OPTIONS.findIndex((o) => o.value === current);

  function choose(next: ThemePref, e: React.MouseEvent<HTMLButtonElement>) {
    if (next === pref) return;
    setBumped(next);
    const doc = document as ViewTransitionDoc;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!doc.startViewTransition || reduce) {
      setPref(next);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty("--reveal-x", `${rect.left + rect.width / 2}px`);
    root.style.setProperty("--reveal-y", `${rect.top + rect.height / 2}px`);
    root.dataset.themeReveal = "";
    const t = doc.startViewTransition(() => flushSync(() => setPref(next)));
    const done = () => delete root.dataset.themeReveal;
    t.finished.then(done, done);
    t.ready.catch(() => {});
  }

  return (
    <fieldset
      className={`relative inline-grid grid-cols-3 rounded-full border border-border-strong bg-background p-1 ${className}`}
    >
      <legend className="sr-only">{T.label}</legend>
      {/* The thumb. */}
      <span
        aria-hidden="true"
        className={`theme-thumb absolute top-1 bottom-1 left-1 rounded-full bg-primary shadow-[0_2px_8px_rgba(54,60,131,0.35)] ${index < 0 ? "opacity-0" : "opacity-100"}`}
        style={{
          width: "calc((100% - 0.5rem) / 3)",
          translate: `${Math.max(index, 0) * 100}% 0`,
        }}
      />
      {OPTIONS.map(({ value, label, Icon, motion }) => {
        const on = current === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            aria-label={withLabels ? undefined : label}
            title={withLabels ? undefined : label}
            onClick={(e) => choose(value, e)}
            onAnimationEnd={() => setBumped(null)}
            className={`acc-press relative z-10 flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-300 ${withLabels ? "h-9 px-3.5 text-[13px]" : "size-8"} ${on ? "text-primary-foreground" : "text-text-dim hover:text-foreground"}`}
          >
            <Icon
              size={withLabels ? 15 : 16}
              strokeWidth={1.9}
              aria-hidden="true"
              className={bumped === value ? motion : undefined}
            />
            {withLabels && <span>{label}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}
