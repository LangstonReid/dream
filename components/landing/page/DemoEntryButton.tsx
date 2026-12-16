"use client";

import { ArrowUpRight } from "lucide-react";
import { DEMO_ENTRY, ROUTES } from "@/lib/copy/landing-page";
import { startDemoCookie } from "@/lib/demo/mode";

/**
 * "Explore demo". When the organizer demo is switched on it starts it the same
 * way the old landing page did (a plain cookie, then a full load of the
 * dashboard on sample data). When it is off, it opens an email to book one.
 */
export function DemoEntryButton({
  className = "lp-demo-entry",
  label = DEMO_ENTRY.label,
  arrow = true,
  onClick,
}: {
  className?: string;
  label?: string;
  arrow?: boolean;
  onClick?: () => void;
}): React.ReactElement {
  const icon = arrow ? <ArrowUpRight aria-hidden="true" size={16} /> : null;
  if (!DEMO_ENTRY.enabled) {
    return (
      <a href={ROUTES.bookDemo} className={className} onClick={onClick}>
        {label} {icon}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={className}
      data-testid="button-open-demo"
      onClick={() => {
        onClick?.();
        document.cookie = startDemoCookie();
        window.location.assign(ROUTES.demo);
      }}
    >
      {label} {icon}
    </button>
  );
}
