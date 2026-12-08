"use client";

import { startDemoCookie } from "@/lib/demo/mode";

/**
 * "Try demo" on the organizer card. It starts the demo by setting a plain
 * cookie, then loads the dashboard as a new page. There is no sign-in: while
 * the cookie is set the app answers from sample data and reaches nothing real.
 * A full page load, not a client navigation, so the dashboard starts with the
 * demo already on.
 */
export function OrganizerDemoButton({
  label,
  className,
}: {
  label: string;
  className: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        document.cookie = startDemoCookie();
        window.location.assign("/dashboard");
      }}
    >
      {label}
    </button>
  );
}
