import { Tag } from "lucide-react";

import { EVENT_CATEGORIES, EVENT_TYPES } from "@/lib/constants";

// Deterministic palette so each category gets a consistent accent rather than
// a neutral gray blob. Values that don't appear in the lookup fall through to
// a hash-based slot further down so we never regress to gray.
const CATEGORY_TONES: Record<string, string> = {
  // EVENT_TYPES
  co_work_session: "bg-blue-50 text-blue-700 border-blue-200",
  founder_dinner: "bg-purple-50 text-purple-700 border-purple-200",
  conference: "bg-indigo-50 text-indigo-700 border-indigo-200",
  hackathon: "bg-pink-50 text-pink-700 border-pink-200",
  community_gathering: "bg-emerald-50 text-emerald-700 border-emerald-200",
  accelerator_demo_day: "bg-amber-50 text-amber-800 border-amber-200",
  hacker_house: "bg-red-50 text-red-700 border-red-200",
  // EVENT_CATEGORIES
  networking: "bg-teal-50 text-teal-700 border-teal-200",
  workshop: "bg-green-50 text-green-700 border-green-200",
  social: "bg-rose-50 text-rose-700 border-rose-200",
  summit: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  other: "bg-slate-50 text-slate-700 border-slate-200",
};

const FALLBACK_TONES: string[] = [
  "bg-sky-50 text-sky-700 border-sky-200",
  "bg-violet-50 text-violet-700 border-violet-200",
  "bg-lime-50 text-lime-700 border-lime-200",
  "bg-orange-50 text-orange-700 border-orange-200",
  "bg-cyan-50 text-cyan-700 border-cyan-200",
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
