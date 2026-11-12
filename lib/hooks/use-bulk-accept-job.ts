"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { bulkAccept } from "@/lib/copy/matches";
import { type BulkAcceptJob, jobIsActive } from "@/lib/organizer/bulk-accept";
import { queryKeys } from "@/lib/query-keys";

const POLL_MS = 3000;

async function fetchLatest(eventId: string): Promise<BulkAcceptJob | null> {
  const res = await fetch(
    `/api/events/${eventId}/admin/bulk-accept-jobs/latest`,
    { cache: "no-store" },
  );
  // Throw, not null: a failed poll must keep what is on screen and be tried
  // again. Returning null would hide the panel and stop the polling.
  if (!res.ok) throw new Error("Could not read the job.");
  const json = (await res.json()) as { data: BulkAcceptJob | null };
  return json.data ?? null;
}

/**
 * The event's "accept many suggestions" job, read from the server. It polls
 * while the job runs, so the progress is the server's, not the page's: a
 * refresh, or coming back later, shows the same thing. `onFinished` runs once
 * when a job that was running stops.
 */
export function useBulkAcceptJob(
  eventId: string,
  options: { onFinished?: () => void } = {},
) {
  const queryClient = useQueryClient();
  const key = queryKeys.admin.bulkAcceptJob(eventId);
  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchLatest(eventId),
    refetchInterval: (q) =>
      jobIsActive(q.state.data?.status) ? POLL_MS : false,
  });
  const job = query.data ?? null;
  const active = jobIsActive(job?.status);

  const wasActive = useRef(false);
  const onFinished = useRef(options.onFinished);
  onFinished.current = options.onFinished;
  useEffect(() => {
    if (wasActive.current && !active) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
      onFinished.current?.();
    }
    wasActive.current = active;
  }, [active, eventId, queryClient]);

  /** Queues the job. The server carries on whether or not this page stays open. */
  async function start(suggestionIds: string[]): Promise<BulkAcceptJob> {
    const res = await fetch(
      `/api/events/${eventId}/admin/ai-suggestions/accept-all`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suggestionIds }),
      },
    );
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
      data?: BulkAcceptJob;
    } | null;
    if (!res.ok || !json?.success || !json.data) {
      // A job that is already running comes back with the refusal; show it.
      if (json?.data) queryClient.setQueryData(key, json.data);
      throw new Error(json?.message ?? bulkAccept.startFailed);
    }
    queryClient.setQueryData(key, json.data);
    return json.data;
  }

  return { job, active, start };
}
