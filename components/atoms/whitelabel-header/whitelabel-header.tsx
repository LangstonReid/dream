import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";

interface WhitelabelHeaderProps {
  /** Event's custom logo URL. When set, renders in place of the Dream wordmark. */
  logoUrl?: string | null;
  /** Event name rendered next to the brand mark when available. */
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
 */
export function WhitelabelHeader({
  logoUrl,
  eventName,
  className,
}: WhitelabelHeaderProps): React.ReactElement {
  return (
    <div
      className={[
        "flex min-h-[72px] min-w-0 items-center gap-4 px-6 sm:px-8",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {logoUrl ? (
        // biome-ignore lint/performance/noImgElement: organizer-uploaded logos are dynamic external URLs.
        <img
          src={logoUrl}
          alt={eventName ? `${eventName} logo` : "Event logo"}
          className="h-12 max-w-[132px] shrink-0 object-contain"
        />
      ) : (
        <>
          <img
            src="/brand/wordmark/logo-dark.svg"
            alt="Dream"
            className="h-10 w-auto shrink-0 select-none dark:hidden"
          />
          <img
            src="/brand/wordmark/logo-light.svg"
            alt="Dream"
            className="hidden h-10 w-auto shrink-0 select-none dark:block"
          />
        </>
      )}
      {eventName && (
        <span className="min-w-0 truncate text-[22px] font-bold leading-tight tracking-normal text-heading sm:text-[24px] font-heading">
          {eventName}
        </span>
      )}
      <div className="ml-auto shrink-0">
        <ThemeToggle />
      </div>
    </div>
  );
}
