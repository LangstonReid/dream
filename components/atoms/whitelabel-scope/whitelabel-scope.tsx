import type { CSSProperties } from "react";

interface WhitelabelScopeProps {
  /** Event's custom accent color in hex (`#rrggbb`). When null/undefined,
   *  children inherit the default Dream primary color from `:root`. */
  accentColor?: string | null;
  children: React.ReactNode;
  className?: string;
}

/**
 * Attendee-only scope wrapper that re-skins the primary brand color for
 * everything inside it (spec J1). It overrides the Tailwind CSS custom
 * properties that the design system reads:
 *   --primary       — used by `bg-primary`, `text-primary`, `border-primary`, etc.
 *   --ring          — used by `focus:ring-primary`
 *   --chart-1       — used by a few analytics-style accents
 *   --sidebar-primary / --sidebar-ring — consistency; not rendered on attendee
 *                                        pages today but cheap to override.
 *
 * Organizer pages never mount this wrapper, so their Dream-default branding
 * is preserved regardless of what any individual event is configured with.
 *
 * Implemented as a server-compatible pure component (no hooks, no state) so
 * it can be used inside both server and client components.
 */
export function WhitelabelScope({
  accentColor,
  children,
  className,
}: WhitelabelScopeProps): React.ReactElement {
  // No custom color → render a transparent pass-through so downstream reads
  // the page's default `:root` variables. Saves a wrapper node in the common
  // case where the organizer didn't set an accent color.
  if (!accentColor) {
    return <div className={className}>{children}</div>;
  }

  const overrides = {
    "--primary": accentColor,
    "--ring": accentColor,
    "--chart-1": accentColor,
    "--sidebar-primary": accentColor,
    "--sidebar-ring": accentColor,
  } as CSSProperties;

  return (
    <div className={className} style={overrides}>
      {children}
    </div>
  );
}
