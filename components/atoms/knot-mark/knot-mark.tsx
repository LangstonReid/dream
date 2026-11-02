/**
 * The knot.
 *
 * The product's visual shorthand for "these two are tied together". It first
 * appears on the onboarding preview, where a rope ties a dreamer's card to
 * their giver's, and reappears wherever a specific match is being pointed at.
 *
 * Small by design: it marks the matched item, it does not compete with it.
 */

/** Shared so every rope and knot in the product is the same red. The values are tokens in `app/globals.css`. */
export const ROPE = "var(--rope)";
export const ROPE_DARK = "var(--rope-dark)";
export const ROPE_LIGHT = "var(--rope-light)";

export function KnotMark({
  size = 18,
  className,
  tone = "rope",
}: {
  size?: number;
  className?: string;
  /**
   * "rope" keeps the red cord used by the onboarding preview. "brand" draws
   * the knot in whatever colour it inherits, shading the tails darker, so the
   * mark sits inside a brand-coloured panel without introducing a second
   * accent. Deriving from currentColor keeps it correct in both themes.
   */
  tone?: "rope" | "brand";
}): React.ReactElement {
  const cord = tone === "brand" ? "currentColor" : ROPE;
  const tail =
    tone === "brand"
      ? "color-mix(in srgb, currentColor 72%, black)"
      : ROPE_DARK;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
    >
      {/*
        Thin strokes and an open loop: at 16px a heavy knot collapses into a
        dot, and the whole point is that it reads as tied.
      */}
      <g transform="translate(12 10)">
        <path
          d="M-8 3 A 8 7.5 0 1 1 8 3"
          fill="none"
          stroke={cord}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M-8 3 C -4 11, 4 11, 8 3"
          fill="none"
          stroke={cord}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* the two tails leaving the knot */}
        <path
          d="M-8 3 L -10 9"
          fill="none"
          stroke={tail}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M8 3 L 10 9"
          fill="none"
          stroke={tail}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
