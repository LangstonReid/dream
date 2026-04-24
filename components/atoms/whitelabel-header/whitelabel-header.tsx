interface WhitelabelHeaderProps {
  /** Event's custom logo URL. When set, renders in place of the Dream wordmark. */
  logoUrl?: string | null;
  /** Event name — used as alt text when the custom logo is shown. */
  eventName?: string;
  /** Optional className override for the wrapper (e.g. contrast tweaks for
   *  dark hero sections). */
  className?: string;
}

/**
 * Small brand header rendered at the top of every attendee-facing page (spec
 * J1). When the event has a `logoUrl` set, it renders the uploaded logo.
 * Otherwise it falls back to the Dream wordmark in the current primary
 * color — which itself cascades from `WhitelabelScope`, so the wordmark
 * automatically re-tints when the organizer sets an accent color.
 *
 * Intentionally minimal — a single row with the brand mark and nothing
 * else. Individual pages add their own titles, hero images, etc.
 */
export function WhitelabelHeader({
  logoUrl,
  eventName,
  className,
}: WhitelabelHeaderProps): React.ReactElement {
  return (
    <div
      className={["flex items-center h-12 px-5 sm:px-6", className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={eventName ? `${eventName} logo` : "Event logo"}
          className="max-h-8 w-auto object-contain"
        />
      ) : (
        <span className="text-lg font-bold tracking-tight text-primary select-none">
          Dream
        </span>
      )}
    </div>
  );
}
