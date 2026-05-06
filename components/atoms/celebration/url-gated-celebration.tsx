"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Celebration } from "./celebration";

interface UrlGatedCelebrationProps {
  /** Query param name to watch for (e.g. "welcome", "first"). */
  param: string;
  /** Param value that triggers the overlay. Default "1". */
  value?: string;
  title: string;
  subtitle?: string;
  /** Additional params to strip from the URL when the overlay dismisses. */
  alsoStrip?: string[];
  /**
   * When false, the overlay never activates (but still strips the param so
   * a stale URL doesn't keep re-triggering on reload). Defaults to true.
   */
  enabled?: boolean;
}

/**
 * Renders a Celebration overlay when a specific URL query param is present,
 * then strips it from the address bar so reload/share can't replay the burst.
 * Wraps its searchParams reader in a Suspense boundary so static-rendered
 * pages don't have to bail out of prerendering.
 */
export function UrlGatedCelebration(
  props: UrlGatedCelebrationProps,
): React.ReactElement {
  return (
    <Suspense fallback={null}>
      <UrlGatedCelebrationInner {...props} />
    </Suspense>
  );
}

function UrlGatedCelebrationInner({
  param,
  value = "1",
  title,
  subtitle,
  alsoStrip,
  enabled = true,
}: UrlGatedCelebrationProps): React.ReactElement | null {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (searchParams.get(param) === value) setActive(true);
  }, [param, value, searchParams, enabled]);

  // Param-strip side-effect: if the param is present but `enabled` is false
  // (e.g. the gating data hasn't loaded yet), we still strip it after a tick
  // so a no-op visit doesn't leave the URL armed for next time.
  useEffect(() => {
    if (enabled) return;
    if (searchParams.get(param) !== value) return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    for (const p of alsoStrip ?? []) next.delete(p);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [enabled, param, value, alsoStrip, searchParams, pathname, router]);

  if (!active) return null;

  const handleDismissed = () => {
    setActive(false);
    const next = new URLSearchParams(searchParams.toString());
    next.delete(param);
    for (const p of alsoStrip ?? []) next.delete(p);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <Celebration
      title={title}
      subtitle={subtitle}
      onDismissed={handleDismissed}
    />
  );
}
