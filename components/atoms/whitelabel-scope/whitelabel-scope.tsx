import type { CSSProperties } from "react";

import { SystemTheme } from "./system-theme";

interface WhitelabelScopeProps {
  /** Event's custom accent color in hex (`#rrggbb`). When null/undefined,
   *  children inherit the default Dream primary color from `:root`. */
  accentColor?: string | null;
  /** The organizer's second colour. Unset keeps the Dream accent. */
  secondaryColor?: string | null;
  /** The organizer's type pair, as font stacks. Unset keeps the page's fonts. */
  typeface?: { display: string; body: string } | null;
  /** The organizer's light, dark or system choice. Unset follows the page. */
  theme?: "light" | "dark" | "system" | null;
  children: React.ReactNode;
  className?: string;
}

/**
 * Attendee-only scope wrapper that re-skins what the organizer chose for
 * everything inside it (spec J1). It overrides the Tailwind CSS custom
 * properties that the design system reads:
 *   --primary, used by `bg-primary`, `text-primary`, `border-primary`, etc.
 *   --ring, used by `focus:ring-primary`
 *   --chart-1, used by a few analytics-style accents
 *   --sidebar-primary / --sidebar-ring, consistency; not rendered on attendee
 *                                        pages today but cheap to override.
 *   --event-secondary, the second colour.
 *   --event-font-display / --event-font-body, the type pair.
 *
 * The colours, the type pairs and the light, dark and system choice all come
 * from the setup editor in the client's design. This wrapper only applies
 * them; it adds no colour, font or theme of its own.
 *
 * Organizer pages never mount this wrapper, so their Dream-default branding
 * is preserved regardless of what any individual event is configured with.
 *
 * Server-compatible apart from the "system" theme, which needs the browser.
 */
export function WhitelabelScope({
  accentColor,
  secondaryColor,
  typeface,
  theme,
  children,
  className,
}: WhitelabelScopeProps): React.ReactElement {
  const overrides: Record<string, string> = {};

  if (accentColor) {
    // Tailwind v4 @theme variables (what bg-primary, text-primary, etc. read)
    overrides["--color-primary"] = accentColor;
    overrides["--color-ring"] = accentColor;
    overrides["--color-chart-1"] = accentColor;
    overrides["--color-sidebar-primary"] = accentColor;
    overrides["--color-sidebar-ring"] = accentColor;
    // Legacy aliases (used by inline style reads & non-Tailwind references)
    overrides["--primary"] = accentColor;
    overrides["--ring"] = accentColor;
    overrides["--chart-1"] = accentColor;
    overrides["--sidebar-primary"] = accentColor;
    overrides["--sidebar-ring"] = accentColor;
  }
  if (secondaryColor) overrides["--event-secondary"] = secondaryColor;
  if (typeface) {
    // Read by the rules at the end of globals.css; see the note there.
    overrides["--event-font-display"] = typeface.display;
    overrides["--event-font-body"] = typeface.body;
  }

  // Nothing chosen → a transparent pass-through, so downstream reads the
  // page's default `:root` variables and the common case adds no styling.
  const style: CSSProperties | undefined =
    Object.keys(overrides).length > 0
      ? ({
          ...overrides,
          ...(typeface ? { fontFamily: typeface.body } : {}),
        } as CSSProperties)
      : undefined;

  const scope = (
    <div
      id={style ? "whitelabel-scope" : undefined}
      className={className}
      style={style}
    >
      {children}
    </div>
  );

  if (theme === "dark") return <div className="dark">{scope}</div>;
  if (theme === "light") return <div className="theme-light">{scope}</div>;
  if (theme === "system") return <SystemTheme>{scope}</SystemTheme>;
  return scope;
}
