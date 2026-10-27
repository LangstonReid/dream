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

/** Four swatches, all existing brand tokens. */
export const ACCENTS = [
  { id: "primary", label: "Indigo", token: "var(--primary)" },
  { id: "purple", label: "Royal purple", token: "var(--brand-purple)" },
  { id: "teal", label: "Teal", token: "var(--success-fg)" },
  { id: "clay", label: "Clay", token: "var(--danger-fg)" },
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
  accent: "primary" as AccentId,
  density: "comfortable" as Density,
};
const STORAGE_KEY = "dream.organizer.appearance";

const AppearanceContext = createContext<Appearance | null>(null);

export function AppearanceProvider({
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
      if (saved.accent) setAccentState(saved.accent);
      if (saved.density) setDensityState(saved.density);
    } catch {
      // A private window or blocked storage just means defaults.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const swatch = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
    // Scoped to the dashboard shell, which reads --org-accent. Setting it on
    // the root keeps portalled drawers and toasts in step.
    root.style.setProperty("--org-accent", swatch.token);
    root.dataset.orgDensity = density;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accent, density }),
      );
    } catch {}
  }, [accent, density]);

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
