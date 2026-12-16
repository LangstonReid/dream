import Link from "next/link";

import { WORDMARK } from "@/lib/copy/landing-page";

/** The Dream wordmark from public/brand, linking home. */
export function Wordmark({
  href = "/",
  className,
  light,
}: {
  href?: string;
  className?: string;
  light?: boolean;
}): React.ReactElement {
  return (
    <Link
      href={href}
      aria-label={WORDMARK.homeLabel}
      className={`lp-wordmark${className ? ` ${className}` : ""}`}
      data-testid="link-wordmark"
    >
      {/* biome-ignore lint/performance/noImgElement: static SVG wordmark */}
      <img
        src={
          light
            ? "/brand/wordmark/logo-light.svg"
            : "/brand/wordmark/logo-dark.svg"
        }
        alt={WORDMARK.alt}
        width={124}
        height={36}
      />
    </Link>
  );
}
