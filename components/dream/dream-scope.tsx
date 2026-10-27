"use client";

/**
 * The Dream-branded ground for accounts and Home.
 *
 * Two jobs. It is never inside an organizer's white label, so every token here
 * is Dream's own; and it wears the attendee's own theme, because after
 * onboarding the organizer's "Onboarding theme" setting no longer applies.
 * The theme is light, dark, or the device's, chosen from Home and remembered
 * on this device.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export type ThemePref = "device" | "light" | "dark";

const THEME_KEY = "dream.theme";
const THEME_EVENT = "dream-theme";

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "device";
  } catch {
    return "device";
  }
}

function subscribe(cb: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", cb);
  query.addEventListener("change", cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", cb);
    query.removeEventListener("change", cb);
  };
}

const resolve = (pref: ThemePref): "light" | "dark" =>
  pref === "device"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : pref;

/** The attendee's theme choice, and a setter every open scope hears. */
export function useThemePref(): [ThemePref, (next: ThemePref) => void] {
  const pref = useSyncExternalStore<ThemePref>(
    subscribe,
    readPref,
    () => "device",
  );
  const set = useCallback((next: ThemePref) => {
    try {
      if (next === "device") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {
      // Not remembered; this page still switches.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);
  return [pref, set];
}

/** True once any scope has hydrated; later scopes mount on the client. */
let hydrated = false;

/**
 * Runs as the scope is parsed, before first paint, so a remembered theme
 * never flashes the other one first.
 */
const PRE_PAINT = `(function(){try{var s=document.currentScript.parentElement;var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);s.classList.add(d?"dark":"theme-light");}catch(e){}})();`;

export function DreamScope({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  const pref = useSyncExternalStore(subscribe, readPref, () => null);
  const [mounted, setMounted] = useState(false);
  // A scope mounted by client navigation can resolve the theme right away;
  // only one arriving in server HTML needs the pre-paint script, and React
  // never runs a client-rendered script anyway.
  const [onClient] = useState(() => hydrated);
  useEffect(() => {
    hydrated = true;
    setMounted(true);
  }, []);
  // Until hydration the pre-paint script owns the class; after, React does.
  const mode = (mounted || onClient) && pref ? resolve(pref) : null;

  return (
    <div
      suppressHydrationWarning
      className={`acct-scope ${mode === "dark" ? "dark" : mode === "light" ? "theme-light" : ""} bg-background text-foreground ${className}`}
    >
      {!onClient && (
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed, local pre-paint theme script.
          dangerouslySetInnerHTML={{ __html: PRE_PAINT }}
          suppressHydrationWarning
        />
      )}
      {children}
    </div>
  );
}

/** The Dream wordmark, swapping with the theme. */
export function Wordmark({ className = "h-7" }: { className?: string }) {
  return (
    <>
      {/* biome-ignore lint/performance/noImgElement: local brand asset, swaps with theme */}
      <img
        src="/brand/wordmark/logo-dark.svg"
        alt="Dream"
        className={`${className} w-auto dark:hidden`}
      />
      {/* biome-ignore lint/performance/noImgElement: local brand asset, swaps with theme */}
      <img
        src="/brand/wordmark/logo-light.svg"
        alt="Dream"
        className={`${className} hidden w-auto dark:block`}
      />
    </>
  );
}
