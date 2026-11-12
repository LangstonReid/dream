"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { runIsActive, runIsStale } from "@/lib/organizer/matching-run-progress";
import { queryKeys } from "@/lib/query-keys";
import type { MatchingRun } from "@/types/entities";

const POLL_MS = 3000;
/** A run nobody has moved for this long is nudged along by an open page. */
const NUDGE_AFTER_MS = 30_000;

async function fetchLatest(eventId: string): Promise<MatchingRun | null> {
  const res = await fetch(`/api/events/${eventId}/admin/ai-matching-runs`, {
    cache: "no-store",
  });
  // Throw, not null: a failed poll must keep what is on screen and be retried.
  if (!res.ok) throw new Error("Could not read the matching run.");
  const json = (await res.json()) as { data: MatchingRun | null };
  return json.data ?? null;
}

/**
 * The event's newest matching run, read from the server. It polls while the
 * run is going, so the screen shows the server's progress and a refresh loses
 * nothing. `onFinished` runs once when a run that was going stops.
 *
 * With `nudge`, a run that nothing has advanced for a while is moved on by one
 * call, so a page that was refreshed mid-run carries it forward even if no
 * scheduled job is running. The server treats this as any other advance.
 */
export function useMatchingRun(
  eventId: string,
  options: { onFinished?: () => void; nudge?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.events.matchingRun(eventId),
    queryFn: () => fetchLatest(eventId),
    refetchInterval: (q) =>
      runIsActive(q.state.data?.status) ? POLL_MS : false,
  });
  const run = query.data ?? null;
  const active = runIsActive(run?.status);

  const wasActive = useRef(false);
  const onFinished = useRef(options.onFinished);
  onFinished.current = options.onFinished;
  useEffect(() => {
    if (wasActive.current && !active) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.events.matchingReadiness(eventId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
      onFinished.current?.();
    }
    wasActive.current = active;
  }, [active, eventId, queryClient]);

  const nudging = useRef(false);
  useEffect(() => {
    if (!options.nudge || !run || nudging.current) return;
    if (!runIsStale(run, Date.now(), NUDGE_AFTER_MS)) return;
    nudging.current = true;
    void fetch(
      `/api/events/${eventId}/admin/ai-matching-runs/${run.id}/advance`,
      {
        method: "POST",
      },
    )
      .catch(() => {})
      .finally(() => {
        nudging.current = false;
        void queryClient.invalidateQueries({
          queryKey: queryKeys.events.matchingRun(eventId),
        });
      });
  }, [run, eventId, options.nudge, queryClient]);

  return { run, active };
}
