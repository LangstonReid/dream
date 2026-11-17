# Load tests

Target: 1,000 attendees in one event, onboarding in the same hour, one matching run finishing in under an hour of cron ticks, no attendee waiting on the model.

## How to run

1. Deploy `next` to the staging Vercel project pointed at the staging Supabase project.
2. Create an event as the seed organizer, activate it (coupon `DREAMFREE` on staging), enable the public join link, set no attendee cap.
3. From your laptop:

   ```bash
   node scripts/load/simulate-onboarding.mjs --base https://<staging>.vercel.app --event <eventId> --count 300 --concurrency 20
   node scripts/load/simulate-onboarding.mjs --base https://<staging>.vercel.app --event <eventId> --count 1000 --concurrency 40
   ```

4. In the organizer dashboard, start matching. Wait for the run to complete (the cron ticks every minute; the start request itself does the first 45 seconds).
5. Run `scripts/load/matching-run-timing.sql` in the Supabase SQL editor and copy the row into the table below.

## What to watch

- `complete` p95 under 2 seconds. It embeds the attendee's entries in `after()`, so the response should not wait on OpenAI.
- Matching: `total_candidates` about 8 per dream; `seconds` for a first run on 1,000 attendees should be under 3,600. A second run on the same texts should be dominated by cache hits and finish in minutes.
- A run's `spend_cents` (on `matching_runs`) stays under `ai_budget_cents` (6,000 by default). The cap applies per run. If a run stops with "reached its spend limit", the default needs raising for large events. `ai_spend_cents` on the event stays as the lifetime total.
- Supabase dashboard: connection count and slow queries during the onboarding burst.

## Results

| Date | Attendees | Concurrency | join p95 | complete p95 | errors | Matching seconds | Candidates | Cost (cents) | Notes |
|---|---|---|---|---|---|---|---|---|---|
| | 300 | 20 | | | | | | | |
| | 1,000 | 40 | | | | | | | |
