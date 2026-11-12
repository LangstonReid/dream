/**
 * The "accept many suggestions" job worker.
 *
 * A job is a row in `bulk_accept_jobs` and the work is done in two stages, both
 * in small chunks so they can stop and resume at any point:
 *
 *   1. accepting: each suggestion becomes a match, ten at a time, no emails;
 *   2. emailing:  each match is notified, a few at a time, paced by the bulk
 *                 email throttle and stopped by the daily cap as usual.
 *
 * The route that creates the job works on it straight away, and the
 * every-minute cron carries on, so nothing depends on the organizer's page
 * staying open. Running a chunk twice is safe: the accept step returns the
 * match it already made, and an already notified match is skipped.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { runAsBulk } from "@/lib/email/_transport";
import { sendMatchNotificationPair } from "@/lib/email/match-notification-orchestrator";
import {
  ACTIVE_STATUSES,
  addUnique,
  type BulkAcceptJob,
  type BulkAcceptStatus,
  jobIsActive,
  nextSlice,
} from "@/lib/organizer/bulk-accept";
import {
  activityLogService,
  eventsService,
  matchesService,
} from "@/lib/services";
import { ACTIVITY_ACTIONS } from "@/types/entities";
import { orchestrateMatchEmail } from "./match-emails.service";
import { getReceiverAttendeeId } from "./matches.service";

/** Matches created at once. Database work only, so this can be generous. */
const ACCEPT_CHUNK = 10;
/** Emails in flight at once; the bulk throttle spaces when each one starts. */
const EMAIL_CHUNK = 4;
/** How long a worker holds a job. Longer than one pass, so none overlap. */
const LEASE_MS = 90_000;
/** An unfinished job that has not moved for this long is stopped. */
const STALE_JOB_MS = 60 * 60 * 1000;

const PUBLIC_COLUMNS =
  "id, status, total, accepted, failed, notified, unsent, error_message, created_at, completed_at";

interface JobRow {
  id: string;
  event_id: string;
  created_by: string;
  status: BulkAcceptStatus;
  suggestion_ids: string[];
  accept_cursor: number;
  match_ids: string[];
  notify_cursor: number;
  total: number;
  accepted: number;
  failed: number;
  notified: number;
  unsent: number;
  error_message: string | null;
}

interface PublicRow {
  id: string;
  status: BulkAcceptStatus;
  total: number;
  accepted: number;
  failed: number;
  notified: number;
  unsent: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

function toJob(row: PublicRow): BulkAcceptJob {
  return {
    id: row.id,
    status: row.status,
    total: row.total,
    accepted: row.accepted,
    failed: row.failed,
    notified: row.notified,
    unsent: row.unsent,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

/** The event's newest job, or null. Pass the organizer's client to apply RLS. */
export async function getLatestBulkAcceptJob(
  client: SupabaseClient,
  eventId: string,
): Promise<BulkAcceptJob | null> {
  const { data } = await client
    .from("bulk_accept_jobs")
    .select(PUBLIC_COLUMNS)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PublicRow>();
  return data ? toJob(data) : null;
}

/**
 * Queues the job. An event has at most one unfinished job, so a second click
 * while one runs returns that one with `created: false`.
 */
export async function createBulkAcceptJob(
  admin: SupabaseClient,
  input: { eventId: string; userId: string; suggestionIds: string[] },
): Promise<{ job: BulkAcceptJob; created: boolean } | { error: string }> {
  const ids = [...new Set(input.suggestionIds)];
  const { data, error } = await admin
    .from("bulk_accept_jobs")
    .insert({
      event_id: input.eventId,
      created_by: input.userId,
      suggestion_ids: ids,
      total: ids.length,
    })
    .select(PUBLIC_COLUMNS)
    .single<PublicRow>();
  if (data) return { job: toJob(data), created: true };
  if (error?.code === "23505") {
    const running = await getLatestBulkAcceptJob(admin, input.eventId);
    if (running && jobIsActive(running.status))
      return { job: running, created: false };
  }
  return { error: error?.message ?? "Could not start the job." };
}

async function loadRow(
  admin: SupabaseClient,
  jobId: string,
): Promise<JobRow | null> {
  const { data } = await admin
    .from("bulk_accept_jobs")
    .select("*")
    .eq("id", jobId)
    .maybeSingle<JobRow>();
  return data;
}

async function patch(
  admin: SupabaseClient,
  jobId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  // Only an unfinished job can change, so a worker that is slow can never
  // overwrite a status the reaper or another worker has already set.
  const { error } = await admin
    .from("bulk_accept_jobs")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", jobId)
    .in("status", [...ACTIVE_STATUSES]);
  if (error) throw new Error(error.message);
}

/** Pushes the lease on while this worker is still going, chunk by chunk. */
async function extendLease(
  admin: SupabaseClient,
  jobId: string,
): Promise<void> {
  await admin
    .from("bulk_accept_jobs")
    .update({ locked_until: new Date(Date.now() + LEASE_MS).toISOString() })
    .eq("id", jobId);
}

/** Takes the job for one pass. False when another worker already holds it. */
async function takeLease(
  admin: SupabaseClient,
  jobId: string,
): Promise<boolean> {
  const now = new Date();
  const { data } = await admin
    .from("bulk_accept_jobs")
    .update({ locked_until: new Date(now.getTime() + LEASE_MS).toISOString() })
    .eq("id", jobId)
    .in("status", [...ACTIVE_STATUSES])
    .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
    .select("id");
  return (data?.length ?? 0) > 0;
}

async function acceptChunk(admin: SupabaseClient, job: JobRow): Promise<void> {
  const slice = nextSlice(job.suggestion_ids, job.accept_cursor, ACCEPT_CHUNK);
  if (slice.length === 0) {
    await patch(admin, job.id, {
      status: job.match_ids.length > 0 ? "emailing" : "completed",
      completed_at: job.match_ids.length > 0 ? null : new Date().toISOString(),
    });
    return;
  }

  const results = await Promise.all(
    slice.map(async (suggestionId) => {
      const { data, error } = await admin.rpc(
        "accept_ai_match_suggestion_for_job",
        {
          p_event_id: job.event_id,
          p_suggestion_id: suggestionId,
          p_actor_id: job.created_by,
        },
      );
      return {
        suggestionId,
        matchId: error || !data ? null : (data as string),
      };
    }),
  );
  const created = results.flatMap((r) => (r.matchId ? [r] : []));
  await Promise.all(
    created.map((r) =>
      activityLogService.logActivity(admin, {
        eventId: job.event_id,
        userId: job.created_by,
        action: ACTIVITY_ACTIONS.MATCH_AI_ACCEPTED,
        metadata: {
          matchId: r.matchId,
          suggestionId: r.suggestionId,
          viaBulkAccept: true,
        },
      }),
    ),
  );

  const matchIds = addUnique(
    job.match_ids,
    created.map((r) => r.matchId as string),
  );
  await patch(admin, job.id, {
    accept_cursor: job.accept_cursor + slice.length,
    match_ids: matchIds,
    accepted: matchIds.length,
    failed: job.failed + (results.length - created.length),
  });
}

interface Notifier {
  event: NonNullable<
    Awaited<ReturnType<typeof eventsService.getEvent>>["data"]
  >;
  organizerName: string;
}

async function loadNotifier(
  admin: SupabaseClient,
  job: JobRow,
): Promise<Notifier | null> {
  const [eventResult, profile] = await Promise.all([
    eventsService.getEvent(admin, job.event_id),
    admin
      .from("users_profiles")
      .select("name, email")
      .eq("id", job.created_by)
      .maybeSingle<{ name: string | null; email: string }>(),
  ]);
  if (!eventResult.data) return null;
  return {
    event: eventResult.data,
    organizerName: profile.data?.name ?? profile.data?.email ?? "The Organizer",
  };
}

/** Emails one match and marks it notified. True when it is sent (or was). */
async function notifyMatch(
  admin: SupabaseClient,
  job: JobRow,
  matchId: string,
  notifier: Notifier,
): Promise<boolean> {
  const match = (await matchesService.getMatch(admin, matchId)).data;
  if (!match) return false;
  if (match.status === "notified") return true;
  const receiverAttendeeId = getReceiverAttendeeId(match);
  if (!receiverAttendeeId) return false;

  const orchestrated = await orchestrateMatchEmail(admin, {
    userId: job.created_by,
    matchId,
    emailType: "match_notification",
    send: () =>
      sendMatchNotificationPair(
        admin,
        match,
        notifier.event,
        notifier.organizerName,
      ),
  });
  if (!orchestrated.success) return false;

  await matchesService.transitionStatus(admin, matchId, "notified");
  await activityLogService.logActivity(admin, {
    eventId: job.event_id,
    userId: job.created_by,
    action: ACTIVITY_ACTIONS.MATCH_NOTIFIED,
    metadata: { matchId, receiverAttendeeId, autoTriggeredByAccept: true },
  });
  return true;
}

async function emailChunk(
  admin: SupabaseClient,
  job: JobRow,
  notifier: Notifier | null,
): Promise<void> {
  const slice = nextSlice(job.match_ids, job.notify_cursor, EMAIL_CHUNK);
  if (slice.length === 0) {
    await patch(admin, job.id, {
      status: "completed",
      completed_at: new Date().toISOString(),
    });
    return;
  }
  const sent = notifier
    ? await runAsBulk(() =>
        Promise.all(slice.map((id) => notifyMatch(admin, job, id, notifier))),
      )
    : slice.map(() => false);
  const ok = sent.filter(Boolean).length;
  await patch(admin, job.id, {
    notify_cursor: job.notify_cursor + slice.length,
    notified: job.notified + ok,
    unsent: job.unsent + (slice.length - ok),
  });
}

/**
 * Works on one job for up to `timeBudgetMs`. Returns when the job is finished,
 * the budget is spent, or another worker has it.
 */
export async function advanceBulkAcceptJob(
  admin: SupabaseClient,
  jobId: string,
  opts: { timeBudgetMs: number },
): Promise<void> {
  if (!(await takeLease(admin, jobId))) return;
  const deadline = Date.now() + opts.timeBudgetMs;
  try {
    let job = await loadRow(admin, jobId);
    let notifier: Notifier | null | undefined;
    while (job && jobIsActive(job.status) && Date.now() < deadline) {
      // A slow chunk of emails must not let the lease run out under it.
      await extendLease(admin, jobId);
      if (job.status === "queued") {
        await patch(admin, jobId, { status: "accepting" });
      } else if (job.status === "accepting") {
        await acceptChunk(admin, job);
      } else {
        notifier ??= await loadNotifier(admin, job);
        await emailChunk(admin, job, notifier);
      }
      job = await loadRow(admin, jobId);
    }
  } catch (error) {
    // The next tick tries again. This write leaves `updated_at` alone: only real
    // progress moves it, so a job that keeps failing is stopped after an hour.
    await admin
      .from("bulk_accept_jobs")
      .update({
        error_message: (error instanceof Error
          ? error.message
          : "Failed"
        ).slice(0, 300),
      })
      .eq("id", jobId);
  } finally {
    await admin
      .from("bulk_accept_jobs")
      .update({ locked_until: null })
      .eq("id", jobId);
  }
}

/** The cron's pass: stop jobs that stalled, then carry on with the live ones. */
export async function advanceActiveBulkAcceptJobs(
  admin: SupabaseClient,
  timeBudgetMs: number,
): Promise<number> {
  const now = Date.now();
  await admin
    .from("bulk_accept_jobs")
    .update({
      status: "failed",
      error_message: "The job made no progress for an hour and was stopped.",
      completed_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    })
    .in("status", [...ACTIVE_STATUSES])
    .lt("updated_at", new Date(now - STALE_JOB_MS).toISOString());

  const { data } = await admin
    .from("bulk_accept_jobs")
    .select("id")
    .in("status", [...ACTIVE_STATUSES])
    .order("updated_at", { ascending: true })
    .limit(3)
    .returns<Array<{ id: string }>>();
  const jobs = data ?? [];
  for (const [index, job] of jobs.entries()) {
    const remaining = timeBudgetMs - (Date.now() - now);
    if (remaining <= 1_000) break;
    await advanceBulkAcceptJob(admin, job.id, {
      timeBudgetMs: Math.floor(remaining / (jobs.length - index)),
    });
  }
  return jobs.length;
}
