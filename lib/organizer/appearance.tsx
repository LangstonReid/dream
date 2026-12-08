"use client";

/**
 * The organizer's own dashboard appearance.
 *
 * This is the organizer's account preference, not the event's white label, so
 * it is stored per browser and applied to the dashboard only. Attendee-facing
 * pages keep the event's own brand and never read this.
 *
 * Theme is deliberately not held here: next-themes already owns it, and two
 * sources for one setting is the bug this whole brief exists to remove.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { trackOrg } from "./analytics";

export type Density = "comfortable" | "compact";

/**
 * Four swatches. The colours themselves live in app/globals.css as
 * `--oa-<id>` (one value per theme, each checked against white button text),
 * and `html[data-org-accent]` swaps the dashboard's primary tokens to match.
 */
export const ACCENTS = [
  { id: "indigo", label: "Indigo", token: "var(--oa-indigo, #363c83)" },
  { id: "purple", label: "Royal purple", token: "var(--oa-purple, #5454a5)" },
  { id: "teal", label: "Teal", token: "var(--oa-teal, #0b7a6d)" },
  { id: "clay", label: "Clay", token: "var(--oa-clay, #a94840)" },
] as const;

export type AccentId = (typeof ACCENTS)[number]["id"];

interface Appearance {
  accent: AccentId;
  density: Density;
  setAccent: (accent: AccentId) => void;
  setDensity: (density: Density) => void;
  reset: () => void;
  /** Table row height in px, so tables do not each invent their own. */
  rowHeight: number;
}

const DEFAULTS = {
  accent: "indigo" as AccentId,
  density: "comfortable" as Density,
};
const STORAGE_KEY = "dream.organizer.appearance";

const AppearanceContext = createContext<Appearance | null>(null);

/**
 * One provider for the whole dashboard. Pages still wrap themselves in it, so
 * a nested one simply defers to the one above rather than keeping a second
 * copy of the choice.
 */
export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const parent = useContext(AppearanceContext);
  if (parent) return <>{children}</>;
  return <AppearanceRoot>{children}</AppearanceRoot>;
}

function AppearanceRoot({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [accent, setAccentState] = useState<AccentId>(DEFAULTS.accent);
  const [density, setDensityState] = useState<Density>(DEFAULTS.density);

  // Read after mount: reading during render would differ between the server
  // pass and the browser and blow up hydration.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<typeof DEFAULTS>;
      const known = ACCENTS.find((a) => a.id === saved.accent);
      if (known) setAccentState(known.id);
      if (saved.density) setDensityState(saved.density);
    } catch {
      // A private window or blocked storage just means defaults.
    }
  }, []);

  // Both choices are attributes on <html>, which app/globals.css turns into
  // colour and spacing. On the root so portalled drawers and toasts follow.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.orgAccent = accent;
    root.dataset.orgDensity = density;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accent, density }),
      );
    } catch {}
  }, [accent, density]);

  // This is the organizer's own dashboard look. Leaving the dashboard hands
  // the page back to its normal brand colours.
  useEffect(() => {
    return () => {
      const root = document.documentElement;
      delete root.dataset.orgAccent;
      delete root.dataset.orgDensity;
    };
  }, []);

  const setAccent = useCallback((next: AccentId) => {
    setAccentState(next);
    trackOrg("org.appearance_changed", { accent: next });
  }, []);

  const setDensity = useCallback((next: Density) => {
    setDensityState(next);
    trackOrg("org.appearance_changed", { density: next });
  }, []);

  const reset = useCallback(() => {
    setAccentState(DEFAULTS.accent);
    setDensityState(DEFAULTS.density);
    trackOrg("org.appearance_changed", { reset: true });
  }, []);

  const value = useMemo<Appearance>(
    () => ({
      accent,
      density,
      setAccent,
      setDensity,
      reset,
      rowHeight: density === "compact" ? 36 : 44,
    }),
    [accent, density, setAccent, setDensity, reset],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): Appearance {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    // Rendered outside the dashboard shell: behave as defaults rather than
    // throwing, so a shared table can be reused on any page.
    return {
      ...DEFAULTS,
      setAccent: () => {},
      setDensity: () => {},
      reset: () => {},
      rowHeight: 44,
    };
  }
  return ctx;
}
