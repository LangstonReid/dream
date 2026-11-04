/**
 * Send pacing for bulk email (FR-EML-2).
 *
 * Resend answers 429 when a key sends faster than its rate limit, and a burst
 * of invites used to turn into a pile of failed rows. `createThrottle` spaces
 * calls so they start at most `perSecond` times a second, in the order they
 * were queued. `retryDelayMs` says how long to wait before trying a failed
 * send again, and whether to try at all.
 *
 * Pacing is per server instance. One request or cron run does the whole bulk
 * send, so that is the unit that has to stay under the limit.
 */

export interface Throttle {
  /** Resolves when it is this caller's turn to start a send. */
  wait(): Promise<void>;
}

export interface ThrottleOptions {
  perSecond: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const realSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function createThrottle(opts: ThrottleOptions): Throttle {
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const gap = Math.ceil(1000 / Math.max(opts.perSecond, 0.01));
  // The earliest time the next send may start. Reserved synchronously, so
  // callers that arrive together are spaced out in arrival order.
  let nextSlot = 0;

  return {
    async wait() {
      const start = Math.max(now(), nextSlot);
      nextSlot = start + gap;
      const delay = start - now();
      if (delay > 0) await sleep(delay);
    },
  };
}

export const MAX_SEND_ATTEMPTS = 3;

export interface RetryDecision {
  retry: boolean;
  delayMs: number;
}

/**
 * Whether a failed send is worth repeating. Rate limits and provider errors
 * are; a rejected address or a bad request is not, and trying again would only
 * repeat the failure.
 *
 * `attempt` is the number of tries made so far (1 after the first).
 */
export function retryDecision(input: {
  attempt: number;
  statusCode?: number | null;
}): RetryDecision {
  const { attempt, statusCode } = input;
  if (attempt >= MAX_SEND_ATTEMPTS) return { retry: false, delayMs: 0 };

  const transient =
    statusCode === 429 ||
    (typeof statusCode === "number" && statusCode >= 500) ||
    statusCode === undefined ||
    statusCode === null;
  if (!transient) return { retry: false, delayMs: 0 };

  // 500ms, then 1500ms.
  return { retry: true, delayMs: 500 * 3 ** (attempt - 1) };
}
