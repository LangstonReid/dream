"use client";

/**
 * The Dream-branded ground for accounts and Home.
 *
 * Two jobs. It is never inside an organizer's white label, so every token here
 * is Dream's own; and it wears the attendee's own theme, because after
 * onboarding the organizer's "Onboarding theme" setting no longer applies.
 * The theme is light, dark, or the device's, chosen from Home and remembered
 * on this device.
 *
 * One choice for the whole product. Light and dark live under `next-themes`'
 * own `theme` key, which the organizer dashboard and the sign-in pages read
 * too, so switching anywhere carries everywhere. "Device" is a marker kept
 * beside it, and wins only while it is set. With nothing stored the answer is
 * light, as it is everywhere else.
 */

import { useTheme } from "next-themes";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export type ThemePref = "device" | "light" | "dark";

/** The shared light or dark choice, the key `next-themes` reads and writes. */
const THEME_KEY = "theme";
/** Set to "device" while the person follows their device. Older builds stored
 *  "light" or "dark" here, which is still honoured when `theme` is empty. */
const DEVICE_KEY = "dream.theme";
const THEME_EVENT = "dream-theme";

function readPref(): ThemePref {
  try {
    const marker = localStorage.getItem(DEVICE_KEY);
    if (marker === "device") return "device";
    const shared = localStorage.getItem(THEME_KEY);
    if (shared === "light" || shared === "dark") return shared;
    if (marker === "light" || marker === "dark") return marker;
    return "light";
  } catch {
    return "light";
  }
}

/** Called by the organizer's own toggle: an explicit pick ends "device". */
export function leaveDevicePref(): void {
  try {
    if (localStorage.getItem(DEVICE_KEY) === "device") {
      localStorage.removeItem(DEVICE_KEY);
    }
  } catch {
    // Nothing stored to clear.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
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
  const { setTheme } = useTheme();
  const set = useCallback(
    (next: ThemePref) => {
      try {
        if (next === "device") localStorage.setItem(DEVICE_KEY, "device");
        else localStorage.removeItem(DEVICE_KEY);
      } catch {
        // Not remembered; this page still switches.
      }
      // Keeps the page-wide theme, and so the dashboard and sign-in, in step.
      setTheme(next === "device" ? resolve("device") : next);
      window.dispatchEvent(new Event(THEME_EVENT));
    },
    [setTheme],
  );
  return [pref, set];
}

/** True once any scope has hydrated; later scopes mount on the client. */
let hydrated = false;

/**
 * Runs as the scope is parsed, before first paint, so a remembered theme
 * never flashes the other one first.
 */
const PRE_PAINT = `(function(){try{var s=document.currentScript.parentElement;var m=localStorage.getItem("${DEVICE_KEY}");var t=localStorage.getItem("${THEME_KEY}");var d=m==="device"?matchMedia("(prefers-color-scheme: dark)").matches:t==="dark"||(t!=="light"&&m==="dark");s.classList.add(d?"dark":"theme-light");}catch(e){}})();`;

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
