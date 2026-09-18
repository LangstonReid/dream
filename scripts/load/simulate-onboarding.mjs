#!/usr/bin/env node
/**
 * Load test: N synthetic attendees join an event through the public join
 * link and complete onboarding, C at a time. Reports latency percentiles and
 * error counts per step. Point it at a staging deployment, never production.
 *
 *   node scripts/load/simulate-onboarding.mjs \
 *     --base https://dream-staging.vercel.app \
 *     --event 22222222-2222-4222-8222-222222222222 \
 *     --count 300 --concurrency 20
 *
 * Requirements on the target: the event is active with a public join link
 * enabled and no attendee cap below --count. Emails go to @example.com
 * addresses, which Resend accepts and drops; with no RESEND_API_KEY the
 * server logs them instead.
 *
 * After the run, start a matching run from the organizer dashboard and time
 * it from the matching_runs row (started_at to completed_at). Record both
 * numbers in docs/load-tests.md.
 */

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith("--")) acc.push([cur.slice(2), arr[i + 1] ?? "true"]);
    return acc;
  }, []),
);
const BASE = (args.base ?? "http://localhost:3000").replace(/\/$/, "");
const EVENT = args.event;
const COUNT = Number(args.count ?? 50);
const CONCURRENCY = Number(args.concurrency ?? 10);
const RUN = args.run ?? Date.now().toString(36);
if (!EVENT) {
  console.error("--event <eventId> is required");
  process.exit(1);
}

const DREAMS = [
  "meet two angels who back consumer health",
  "hire a founding engineer with mobile experience",
  "find a distribution partner in Mexico",
  "honest feedback on my seed deck by Friday",
  "a mentor who has sold a company",
  "pilot with two hospital systems this quarter",
  "learn enough SQL to be dangerous",
  "a stage at a 500-person conference",
];
const GIVES = [
  "intro to three angels in consumer health",
  "refer two senior mobile engineers",
  "distribute your product through my retail network in Mexico",
  "a line-by-line teardown of your deck",
  "monthly office hours on go-to-market",
  "a pilot inside our 300-person company",
  "teach you enough SQL in three sessions",
  "a speaking slot at our 600-person conference",
];
const CATS = [
  "Investors",
  "Hiring",
  "Partners",
  "Feedback",
  "Mentor",
  "Customers",
  "Learning",
  "Stage",
];

const pick = (arr, i) => arr[i % arr.length];
const timings = { join: [], complete: [] };
const errors = { join: 0, complete: 0 };

async function timed(bucket, fn) {
  const t0 = performance.now();
  try {
    return await fn();
  } finally {
    timings[bucket].push(performance.now() - t0);
  }
}

async function onboardOne(i) {
  const email = `load-${RUN}-${i}@example.com`;
  const name = `Load Tester ${i}`;

  const join = await timed("join", () =>
    fetch(`${BASE}/api/event/${EVENT}/public-join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, email }),
    }),
  );
  if (!join.ok) {
    errors.join++;
    return;
  }
  const joinJson = await join.json();
  const token = joinJson?.data?.token;
  if (!token) {
    errors.join++;
    return;
  }

  const form = new FormData();
  form.append("token", token);
  form.append(
    "profile",
    JSON.stringify({
      fullName: name,
      phone: `+1415555${String(1000 + (i % 9000)).padStart(4, "0")}`,
    }),
  );
  form.append(
    "dreams",
    JSON.stringify([
      { description: pick(DREAMS, i), category: pick(CATS, i), tags: [] },
      {
        description: pick(DREAMS, i + 3),
        category: pick(CATS, i + 3),
        tags: [],
      },
    ]),
  );
  form.append(
    "gives",
    JSON.stringify([
      {
        description: pick(GIVES, i + 1),
        category: pick(CATS, i + 1),
        tags: [],
      },
      {
        description: pick(GIVES, i + 5),
        category: pick(CATS, i + 5),
        tags: [],
      },
    ]),
  );
  form.append(
    "demographics",
    JSON.stringify({ race: "", age: "", location: "Los Angeles, US" }),
  );

  const complete = await timed("complete", () =>
    fetch(`${BASE}/api/onboarding/${EVENT}/complete`, {
      method: "POST",
      body: form,
    }),
  );
  if (!complete.ok) errors.complete++;
}

function pct(arr, p) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return Math.round(
    sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))],
  );
}

const started = performance.now();
let next = 0;
async function worker() {
  while (next < COUNT) {
    const i = next++;
    try {
      await onboardOne(i);
    } catch (err) {
      errors.complete++;
      console.error(`attendee ${i}:`, err instanceof Error ? err.message : err);
    }
    if (i % 25 === 0) process.stdout.write(`.${i}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
const elapsed = (performance.now() - started) / 1000;

console.log(
  `\n\nRun ${RUN}: ${COUNT} attendees, concurrency ${CONCURRENCY}, ${elapsed.toFixed(1)}s total`,
);
for (const step of ["join", "complete"]) {
  const t = timings[step];
  console.log(
    `${step.padEnd(9)} n=${t.length} p50=${pct(t, 50)}ms p95=${pct(t, 95)}ms p99=${pct(t, 99)}ms errors=${errors[step]}`,
  );
}
console.log(`throughput ${(COUNT / elapsed).toFixed(1)} attendees/s`);
if (errors.join + errors.complete > 0) process.exitCode = 1;
