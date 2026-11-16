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
 * server logs them instead. With EMAIL_PROVIDER=smtp they are really sent,
 * bounce, and count toward the mailbox's daily limit: turn email off on the
 * target first.
 *
 * Each attendee writes their own --per-side (default 3) dreams and gives, so
 * the score cache behaves as it would at a real event. --repeat-texts brings
 * back the old eight shared texts, which mostly measures cache hits.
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

/**
 * Real attendees write different things, and the score cache is keyed by the
 * exact text. Eight repeated texts would leave about 64 distinct pairs, so
 * nearly every pair after the first minute would be a cache hit with no model
 * call, and a run would look far faster and cheaper than a real event.
 * By default each attendee gets their own wording, occupation and bio.
 * Pass --repeat-texts to reproduce the old eight-text behaviour.
 */
const PER_SIDE = Math.min(Math.max(Number(args["per-side"] ?? 3), 1), 3);
const REPEAT_TEXTS = args["repeat-texts"] === "true";

const DREAM_ASKS = [
  "an introduction to",
  "advice from",
  "a call with",
  "honest feedback from",
  "a warm referral to",
  "a working session with",
  "a partnership with",
  "mentoring from",
];
const DREAM_WHO = [
  "angel investors who back consumer health",
  "a founding engineer with mobile experience",
  "a distribution partner for retail stores",
  "someone who has run a seed round",
  "an operator who has sold a company",
  "a hospital system innovation team",
  "a data analyst who knows SQL",
  "a conference organizer booking speakers",
  "a growth marketer for B2B software",
  "a lawyer who handles startup equity",
  "a product designer for fintech apps",
  "a recruiter for sales hires",
];
const GIVE_OFFERS = [
  "I can introduce you to",
  "I can review work with",
  "I can host a session with",
  "I can share my notes on",
  "I can open a pilot with",
  "I can coach you on",
];
const GIVE_WHAT = [
  "three angels in consumer health",
  "senior mobile engineers I have hired",
  "my retail network across the region",
  "a line-by-line deck teardown",
  "go-to-market for a first product",
  "our 300-person company as a pilot site",
  "SQL basics in three sessions",
  "speaking slots at our yearly conference",
  "B2B paid acquisition that worked for us",
  "equity and vesting terms for founders",
  "fintech onboarding design patterns",
  "hiring a first sales team",
];
const CITIES = [
  "Austin",
  "Denver",
  "Lagos",
  "Toronto",
  "Berlin",
  "Mexico City",
  "Seattle",
  "Nairobi",
  "Boston",
  "Lisbon",
  "Atlanta",
  "Singapore",
];
const JOBS = [
  "Founder",
  "Product manager",
  "Engineer",
  "Investor",
  "Designer",
  "Sales lead",
  "Researcher",
  "Operator",
  "Marketer",
  "Clinician",
  "Recruiter",
  "Analyst",
];
const TIMING = [
  "this month",
  "before the summer",
  "this quarter",
  "by year end",
  "in the next six weeks",
  "before our launch",
];

function dreamText(i, k) {
  if (REPEAT_TEXTS) return pick(DREAMS, i + k * 3);
  const n = i * 3 + k;
  return `${pick(DREAM_ASKS, n)} ${pick(DREAM_WHO, n * 7 + i)} in ${pick(CITIES, i + k * 5)}, ${pick(TIMING, n + i)} (attendee ${i}, need ${k + 1})`;
}

function giveText(i, k) {
  if (REPEAT_TEXTS) return pick(GIVES, i + 1 + k * 4);
  const n = i * 3 + k;
  return `${pick(GIVE_OFFERS, n * 5 + i)} ${pick(GIVE_WHAT, n * 11 + k)}, based in ${pick(CITIES, i * 7 + k)} (attendee ${i}, offer ${k + 1})`;
}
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
      ...(REPEAT_TEXTS
        ? {}
        : {
            occupation: pick(JOBS, i * 5 + 1),
            oneLiner: `${pick(JOBS, i * 5 + 1)} in ${pick(CITIES, i)}, attendee ${i}`,
          }),
    }),
  );
  const sides = Array.from({ length: PER_SIDE }, (_, k) => k);
  form.append(
    "dreams",
    JSON.stringify(
      sides.map((k) => ({
        description: dreamText(i, k),
        category: pick(CATS, i + k * 3),
        tags: [],
      })),
    ),
  );
  form.append(
    "gives",
    JSON.stringify(
      sides.map((k) => ({
        description: giveText(i, k),
        category: pick(CATS, i * 3 + k + 1),
        tags: [],
      })),
    ),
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
