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

interface Appearance {
  density: Density;
  setDensity: (density: Density) => void;
  reset: () => void;
  /** Table row height in px, so tables do not each invent their own. */
  rowHeight: number;
}

const DEFAULTS = {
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
  const [density, setDensityState] = useState<Density>(DEFAULTS.density);

  // Read after mount: reading during render would differ between the server
  // pass and the browser and blow up hydration.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<typeof DEFAULTS>;
      if (saved.density) setDensityState(saved.density);
    } catch {
      // A private window or blocked storage just means defaults.
    }
  }, []);

  // Density is an attribute on <html>, which app/globals.css turns into
  // spacing. On the root so portalled drawers and toasts follow. Colour is
  // the Dream brand for every organizer, so there is no accent choice; an
  // accent saved by an older build is cleared here.
  useEffect(() => {
    const root = document.documentElement;
    delete root.dataset.orgAccent;
    root.dataset.orgDensity = density;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ density }));
    } catch {}
  }, [density]);

  // This is the organizer's own dashboard look. Leaving the dashboard hands
  // the page back to its normal brand colours.
  useEffect(() => {
    return () => {
      const root = document.documentElement;
      delete root.dataset.orgDensity;
    };
  }, []);

  const setDensity = useCallback((next: Density) => {
    setDensityState(next);
    trackOrg("org.appearance_changed", { density: next });
  }, []);

  const reset = useCallback(() => {
    setDensityState(DEFAULTS.density);
    trackOrg("org.appearance_changed", { reset: true });
  }, []);

  const value = useMemo<Appearance>(
    () => ({
      density,
      setDensity,
      reset,
      rowHeight: density === "compact" ? 36 : 44,
    }),
    [density, setDensity, reset],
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
      setDensity: () => {},
      reset: () => {},
      rowHeight: 44,
    };
  }
  return ctx;
}
