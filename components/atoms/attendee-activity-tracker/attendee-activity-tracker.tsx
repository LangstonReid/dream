"use client";

import { useEffect } from "react";

interface AttendeeActivityTrackerProps {
  eventId: string;
  token: string;
  action: string;
  matchId?: string;
}

/**
 * Fire-and-forget client tracker. Dedup is enforced on the server, so mounting
 * this multiple times (e.g. Next.js dev-mode double-invoke) is safe.
 */
export function AttendeeActivityTracker({
  eventId,
  token,
  action,
  matchId,
}: AttendeeActivityTrackerProps): null {
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/event/${eventId}/attendee-activity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action, matchId }),
      signal: controller.signal,
    }).catch(() => {
      // Observational logging — failures are non-fatal and intentionally silent.
    });
    return () => controller.abort();
  }, [eventId, token, action, matchId]);

  return null;
}
