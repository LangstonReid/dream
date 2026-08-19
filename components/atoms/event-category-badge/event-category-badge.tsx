import { Tag } from "lucide-react";

import { EVENT_CATEGORIES, EVENT_TYPES } from "@/lib/constants";

// Deterministic palette so each category gets a consistent accent rather than
// a neutral gray blob. Values that don't appear in the lookup fall through to
// a hash-based slot further down so we never regress to gray.
const CATEGORY_TONES: Record<string, string> = {
  // EVENT_TYPES
  co_work_session: "bg-info-bg text-info-fg border-info-bd",
  founder_dinner: "bg-primary-tint text-primary border-primary-tint-bd",
  conference: "bg-primary-tint text-primary border-primary-tint-bd",
  hackathon: "bg-info-bg text-info-fg border-info-bd",
  community_gathering: "bg-success-bg text-success-fg border-success-bd",
  accelerator_demo_day: "bg-warning-bg text-warning-fg border-warning-bd",
  hacker_house: "bg-danger-bg text-danger-fg border-danger-bd",
  // EVENT_CATEGORIES
  networking: "bg-accent-bg text-accent-foreground border-accent-bd",
  workshop: "bg-success-bg text-success-fg border-success-bd",
  social: "bg-info-bg text-info-fg border-info-bd",
  summit: "bg-primary-tint text-primary border-primary-tint-bd",
  other: "bg-surface-2 text-muted-foreground border-border",
};

const FALLBACK_TONES: string[] = [
  "bg-info-bg text-info-fg border-info-bd",
  "bg-primary-tint text-primary border-primary-tint-bd",
  "bg-success-bg text-success-fg border-success-bd",
  "bg-warning-bg text-warning-fg border-warning-bd",
  "bg-accent-bg text-accent-foreground border-accent-bd",
];

function hashIndex(key: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % mod;
}

/** Convert a stored category value like "founder_dinner" / "FOUNDER_DINNER"
 *  into a readable label ("Founder Dinner"). Prefers the curated labels from
 *  EVENT_TYPES / EVENT_CATEGORIES so copy-edits there flow everywhere. */
export function formatCategoryLabel(raw: string): string {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, "_");
  const match =
    EVENT_TYPES.find((t) => t.value === normalized) ??
    EVENT_CATEGORIES.find((c) => c.value === normalized);
  if (match) return match.label;
  return normalized
    .split("_")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

interface EventCategoryBadgeProps {
  category: string;
  /** Show the inline Tag icon. Off by default to keep badges compact. */
  withIcon?: boolean;
  /** md variant reads a bit larger for the event detail header. */
  size?: "sm" | "md";
  className?: string;
}

export function EventCategoryBadge({
  category,
  withIcon = false,
  size = "sm",
  className,
}: EventCategoryBadgeProps): React.ReactElement {
  const normalized = category.trim().toLowerCase().replace(/\s+/g, "_");
  const tone =
    CATEGORY_TONES[normalized] ??
    FALLBACK_TONES[hashIndex(normalized, FALLBACK_TONES.length)];

  const sizeClass =
    size === "md"
      ? "text-xs px-2.5 py-1 gap-1.5"
      : "text-[11px] px-2 py-0.5 gap-1";

  return (
    <span
      className={[
        "inline-flex items-center rounded-full border font-medium",
        sizeClass,
        tone,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {withIcon && <Tag size={size === "md" ? 11 : 9} className="shrink-0" />}
      {formatCategoryLabel(category)}
    </span>
  );
}
