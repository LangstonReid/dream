"use client";

import { useEffect, useState } from "react";

/**
 * Follows the device's light or dark setting for an event that chose
 * "system". It starts light, which is what the server renders, and switches
 * once the browser says otherwise, so a device in dark mode sees one brief
 * light frame on load. Moving that to a cookie or a blocking script would
 * remove it; not needed for a setting an organizer rarely picks.
 */
export function SystemTheme({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    setDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => setDark(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return <div className={dark ? "dark" : "theme-light"}>{children}</div>;
}
