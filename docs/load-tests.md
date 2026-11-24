# Load tests

Targets (SRS): matching within 2 minutes at 300 attendees and 5 minutes at 1,000; p95 page load under 1.5 seconds on Home and the organizer dashboard; spend at or under $10 at 300 and $50 at 1,000; zero send errors on Resend test addresses.

## Summary

| Asked | Result |
|---|---|
| 300 attendees, matching within 2 minutes | **Met:** 1m59s on two cold runs, $3.54 each |
| 1,000 attendees, matching within 5 minutes | **Not met:** 7.5 minutes (best case, $6.84). Retrieval was cut from 4.8 to about 1.5 minutes; scoring (5.4 minutes) is now the longest stage. |
| Matching coverage | 300: 94% of attendees have 3 or more matches, 4 have none. 1,000: not representative, because the test texts match poorly. |
| Send errors | 0 in 120 emails on SMTP. Not run on Resend. |
| Join and complete times | A 20-attendee join sample and a 100-attendee complete run on SMTP (complete p50 9.9 s). Not at 300 or 1,000. |
| Page speed | Join page server response p95 1.2 s. Organizer dashboard data ready in 6 to 8 s at 1,000 attendees, above 1.5 s. |


## How to run

1. Deploy `next` to the staging Vercel project pointed at the staging Supabase project.
2. Create an event as the seed organizer, activate it (coupon `DREAMFREE` on staging), enable the public join link, set no attendee cap.
3. From your laptop:

   ```bash
   node scripts/load/simulate-onboarding.mjs --base https://<staging>.vercel.app --event <eventId> --count 300 --concurrency 20
   node scripts/load/simulate-onboarding.mjs --base https://<staging>.vercel.app --event <eventId> --count 1000 --concurrency 40
   ```

   Public join allows 20 attempts per IP per hour, so one machine can create at most 20 attendees an hour this way. The 1,000-attendee test event was created directly in the database for that reason.

4. In the organizer dashboard, start matching. Wait for the run to complete. The start request works for up to 240 seconds; the page's advance calls and the cron, which ticks every minute, carry the run on.
5. Run `scripts/load/matching-run-timing.sql` in the Supabase SQL editor and copy the row into the table below.

## What to watch

- `complete` p95 under 2 seconds. It embeds the attendee's entries in `after()`, so the response should not wait on OpenAI.
- Matching: `total_candidates` about 8 per dream; `seconds` for a first run should be under 120 at 300 attendees and under 300 at 1,000 (SRS NFR-1). A second run on the same texts should be dominated by cache hits and finish in minutes.
- A run's `spend_cents` (on `matching_runs`) stays under `ai_budget_cents` (6,000 by default). The cap applies per run. If a run stops with "reached its spend limit", the default needs raising for large events. `ai_spend_cents` on the event stays as the lifetime total.
- Supabase dashboard: connection count and slow queries during the onboarding burst.

## Results

| Date | Attendees | Concurrency | join p95 | complete p95 | errors | Matching seconds | Candidates | Cost (cents) | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 2026-11-24 | 300 | 20 | not measured | not measured | 0 run failures | 119.3 | 4,800 pairs | 354 | Run 1, cold |
| 2026-11-24 | 300 | 20 | not measured | not measured | 0 run failures | 119.0 | 4,800 pairs | 355 | Run 2, cold |
| 2026-11-24 | 1,000 | seeded in the database | not measured | not measured | 0 run failures | 449 | 24,000 pairs | 684 | Cold. Test texts match poorly, so this is a best case. See the 1,000 section. |
| 2026-11-24 | 20 of 100 tried | 10 | see the join section | 8,561 | 0 send errors; 83 joins refused by the join limit | n/a | n/a | n/a | Staging on SMTP, real emails to one inbox. Not a matching run. |
| 2026-11-24 | 100 (completion only) | 10 | n/a | 11,658 | 0 send errors in 100 emails | n/a | n/a | n/a | Staging on SMTP, real emails to one inbox. Join step skipped (join limit). Not a matching run. |

## 300 attendees: breakdown

Setup: staging, commit `2ddb6c6` (one scoring call per dream, two database calls per batch), Supabase compute size Micro (1 GB, shared). Before each run the event's suggestions and cached scores were deleted, so every pair was scored again. Models: `gpt-6.1-terra` (scoring, verification), `gpt-6-luna` (explanations). The runs measure matching only: join and complete times and email sends were not measured.

### Time by stage (seconds)

| Stage | Run 1 | Run 2 |
|---|---|---|
| Retrieval | 17 | 16 |
| Scoring and verification | 49 | 51 |
| Explanations | 29 | 30 |
| Other (balancing, hand-offs between stages) | 24 | 22 |
| Total | 119.3 | 119.0 |

Run 1 started 05:32:21 UTC and Run 2 started 06:22:46 UTC. The target is 120 seconds.

### Calls, tokens and cost

| Step | Model | Calls (1 / 2) | Input tokens (1 / 2) | Output tokens (1 / 2) | Cost (1 / 2) |
|---|---|---|---|---|---|
| Scoring | gpt-6.1-terra | 598 / 600 | 1,601,504 / 1,606,846 | 216,763 / 217,262 | $1.61 / $1.62 |
| Verification | gpt-6.1-terra | 531 / 531 | 1,291,763 / 1,297,053 | 115,380 / 115,871 | $1.87 / $1.88 |
| Explanations | gpt-6-luna | 116 / 118 | 141,747 / 143,414 | 79,136 / 79,829 | $0.05 / $0.05 |
| Total | | 1,245 / 1,249 | | | $3.54 / $3.55 |

Embeddings were stored at onboarding and cost nothing during the run. Target: at most $10.

### Page response time (staging, 2026-11-24)

60 sequential GET requests per page, full HTML downloaded, from one laptop outside the US (network time included). This is server response time, not browser rendering (no JavaScript or image load). Target: p95 under 1.5 seconds.

| Page | p50 | p95 | Slowest | Status |
|---|---|---|---|---|
| `/` | 521 ms | 588 ms | 1,106 ms | 60 x 200 |
| `/event/<id>/join` | 670 ms | 896 ms | 967 ms | 60 x 200 |
| `/start` | 100 ms | 121 ms | 712 ms | 60 x 200 |
| `/privacy` | 101 ms | 130 ms | 606 ms | 60 x 200 |
| `/api/health` | 495 ms | 668 ms | 729 ms | 60 x 200 |

### Matching coverage (Run 1)

| Measure | Value |
|---|---|
| Suggestions saved | 2,916 |
| Failed verification | 60 |
| Passed verification | 2,856 |
| Passed and at or above the strictness threshold | 2,769 |
| Shown after balancing | 923 |
| Mutual pairs | 322 |
| Attendees with 3 or more shown matches | 284 of 301 (94%) |
| Attendees with at least 1 shown match | 297 of 301 |
| Attendees with no shown match | 4 |
| Most shown matches for one attendee | 7 |
| Average shown matches per attendee | 6.2 |
| Matches added to reach the minimum of 3 | 4 |
| Score: median, average, lowest, highest | 95, 90.7, 55, 98 |
| Bands (all saved suggestions) | 2,127 excellent, 642 strong, 85 workable, 2 borderline |
| Shown matches with an explanation | 923 of 923 |

## 1,000 attendees: breakdown

Setup: staging, commit `d4a87cc` (event index for retrieval, matching in slices, advance requests with a time budget) plus migration `20261124000005` (index search width 400, applied by hand on staging). Supabase compute size Micro (1 GB, shared). The event has 1,000 attendees with 3 Dreams and 3 Gives each (3,000 of each), seeded straight into the database with the text generator in `scripts/load/simulate-onboarding.mjs`, so no email was sent and join and complete times were not measured. Their embeddings were already stored, as they are at onboarding on a real event. Before the run the event's suggestions and cached scores were deleted, so every pair was scored again. Models: `gpt-6.1-terra` (scoring, verification), `gpt-6-luna` (explanations).

### Time by stage

The run started 10:04:34 UTC and completed 10:12:03 UTC. The target is 300 seconds.

| Stage | Time | Notes |
|---|---|---|
| Retrieval | about 93 s | 3 slices of Dreams, see below |
| Scoring and verification | 324 s | 3,000 scoring calls for 24,000 pairs, about 74 pairs per second; verification overlaps |
| Explanations | 9 s | only 40 calls, see the note on test data |
| Other (balancing, hand-offs between stages) | about 23 s | |
| Total | 449 s (7.5 min) | |

### Retrieval

Each call compares the event's Dreams with its Gives, in slices, and records the path it took in the `retrieval_slice` log line.

| Slice | Dreams | Path | Time |
|---|---|---|---|
| 1 | 500 | index tried, recall of the top 8 was 0.96 (bar 0.98), so exact search | 55 s |
| 2 | 1,500 | event index, recall 1.00 | not logged |
| 3 | 1,000 | event index, recall 1.00 | 9.9 s |

Retrieval took about 93 s because slice 1 failed the accuracy check (96% of the exact top 8 against a bar of 98%) and was searched exactly, which took 55 s. Slice 3 took 9.9 s, and a separate test of a 1,500-dream slice took 16.5 s. The check runs on 25 dreams per slice, so whether a slice passes varies from run to run, and an occasional fall back to exact search is expected. It protects match quality and costs time, not money. When every slice passes, retrieval takes about 40 s (estimate).

Exact search for the whole event took about 4.8 minutes on this database. The index is built per call for one event and dropped afterwards, and each call checks it against the exact answer on 25 Dreams, falling back to exact search when it is below the bar.

### Calls, tokens and cost

| Step | Model | Calls | Input tokens | Output tokens | Cost |
|---|---|---|---|---|---|
| Scoring | gpt-6.1-terra | 3,000 | 8,190,000 | 1,110,000 | $6.06 |
| Verification | gpt-6.1-terra | 179 | 480,000 | 60,000 | $0.76 |
| Explanations | gpt-6-luna | 40 | 50,000 | 30,000 | $0.02 |
| Total | | 3,219 | | | $6.84 |

Target: at most $50.

### Where the time and the money go

| Stage | 300 attendees: time | 300: cost | 1,000 attendees: time | 1,000: cost |
|---|---|---|---|---|
| Retrieval | 17 s | $0 | about 93 s | $0 |
| Scoring and verification | 49 s | $3.48 | 324 s | $6.82 |
| Explanations | 29 s | $0.05 | 9 s | $0.02 |
| Other (balancing, hand-offs) | 24 s | $0 | about 23 s | $0 |
| Total | 119 s | $3.54 | 449 s | $6.84 |

Scoring and verification take 72% of the time at 1,000 attendees and 99.7% of the spend. Retrieval and the rest cost nothing in model calls. Spend is not the limit: $6.84 against $50 allowed at 1,000. More model calls in flight would score the same pairs faster at about the same cost. The 300-attendee column is the first run; the 1,000 column is the best case described above.

### Matching coverage

Not representative. The test texts are built from random templates, so the nearest Gives for a Dream are not topically related. A sample of 300 scored pairs all scored under 30. The 300-attendee event used coherent texts and shows what a normal event looks like (94% of attendees with 3 or more matches).

| Measure | Value |
|---|---|
| Pairs scored | 24,000 |
| Suggestions saved | 1,381 |
| Failed verification | 7 |
| Shown after balancing | 314 |
| Attendees with 3 or more shown matches | 99 of 1,000 |
| Attendees with at least 1 shown match | 196 |
| Attendees with no shown match | 804 |
| Most shown matches for one attendee | 7 |
| Score: median, average, lowest, highest | 85, 82.1, 65, 95 |
| Shown matches with an explanation | 314 of 314 |

### What this means for the 5 minute target

- Measured: 7.5 minutes, not under 5. This is a best case. Few pairs scored 50 or more, so verification (179 calls) and explanations (40 calls) barely ran.
- A normal event does more work. Using the 300-attendee ratios, 24,000 pairs would need about 3,000 verification calls and about 390 explanation calls, roughly 10 to 12 minutes and about $17.
- Scoring is the longest stage (about 5.4 minutes for 3,000 calls, 64 at a time). Retrieval is no longer the main cost, after the event index.
- Ways to get under 5 minutes, not tried: a larger database (Large has 2 dedicated cores), more calls in flight at once, or fewer candidates per Dream.

### Earlier attempts on this event, now fixed

| Attempt | Result | Cause | Fix |
|---|---|---|---|
| 1 | failed in retrieval, "lock timeout" | the cron started a second retrieval while the first was still running | one retrieval per run at a time |
| 2 | failed in retrieval, "upstream request timeout" | one retrieval call took longer than the 2 minutes the database connection allows | retrieval in slices |
| 3 | scoring at 27 pairs per second | an advance call did one round of 64 batches, and the start request had used its time on retrieval | advance requests work for a time budget (240 s) |
| 4 | retrieval 4.8 minutes by exact search | 9 million comparisons on a shared 2-core database | event index with an exact check and fallback |

### Page speed on the 1,000-attendee event (staging, 2026-11-24)

Server response, as for the 300-attendee event: 60 sequential GET requests of the event's join page from one laptop outside the US, full HTML downloaded.

| Page | p50 | p95 | Slowest | Status |
|---|---|---|---|---|
| `/event/<id>/join` | 656 ms | 1,226 ms | 1,967 ms | 60 x 200 |
| `/` | 517 ms | 641 ms | 695 ms | 60 x 200 |
| `/api/health` | 508 ms | 709 ms | 869 ms | 60 x 200 |

Browser timing of the join page, from the browser's own performance data: the page loaded inside a frame in a Chrome tab on that laptop, each load with a unique address. The HTML is fetched fresh each time and the scripts and styles come from the browser cache, so these are repeat visits. A first visit with an empty cache is slower.

| Measure | Loads | p50 | p95 | Slowest |
|---|---|---|---|---|
| Time to first byte | 12 | 83 ms | 200 ms | 200 ms |
| DOM content loaded | 12 | 1,426 ms | 1,857 ms | 1,857 ms |
| Load event | 12 | 1,575 ms | 1,993 ms | 1,993 ms |
| First contentful paint | 8 | 1,804 ms | 2,744 ms | 2,744 ms |

The target is p95 page load under 1.5 seconds. The server answers inside it (p95 1,226 ms for the HTML), but first paint and load in this browser are above it (first paint p95 2.7 s, load p95 2.0 s) over a long network path. Largest contentful paint was not available, because Chrome does not report it for a page inside a frame. The join page is the same code for the 300-attendee event, whose server response is in the table above.

### Join, complete and email sends on SMTP (staging, 2026-11-24)

Setup: a new empty event, the load script with its addresses changed to one real inbox with plus tags (so nothing bounces), staging on SMTP (`/api/health` reports `emailProvider: smtp`), 100 attendees at concurrency 10 after a 3-attendee smoke run. Matching was not started.

Only 20 of the 103 attempts could join. The public join route allows 20 attempts per IP per hour (`app/api/event/[eventId]/public-join/route.ts`). The 3 smoke attendees and the first 17 of the main run used them up, and the other 83 were refused with "too many requests". So one machine cannot create more than 20 attendees an hour through the join link, and the 300 and 1,000 attendee onboarding runs cannot be done this way from one machine.

| Measure | Result |
|---|---|
| Attempts, accepted, refused | 103, 20, 83 (refused by the join limit) |
| Joined and finished onboarding | 20 of 20 accepted |
| Complete request, 17 attendees (main run) | p50 6,601 ms, p95 8,561 ms |
| Complete request, 3 attendees (smoke run) | p50 5,278 ms, p95 6,376 ms |
| Join request, accepted | about 1.7 to 1.9 s (smoke run, 3 attendees). The main run's join times include the 83 refusals, so they are not used. |
| Emails sent | 20 (`account_setpassword`), 20 `sent`, 0 errors, 0 retries, first at 10:38:25 and last at 10:39:32 UTC |

- Complete is well above its 2 second goal on SMTP. The account email is sent inside the request, and an SMTP send takes several seconds. Whether Resend is faster has not been measured.
- No send errors in these 20 emails.
- The attendees were left unverified, so onboarding sent only this one email and computed no embeddings; a verified attendee also gets the dashboard email.
- A sample of 20 is small, and its p95 is close to its slowest request.

### Complete request at volume, and emails, on SMTP (staging, 2026-11-24)

The join limit above stops one machine joining more than 20 attendees an hour, so this run skips the join step: 100 attendees were created in the database with a token each (verified, as an invited attendee is), and each called the complete request with its token, 10 at a time. The attendees' addresses are one real inbox with plus tags. Staging was on SMTP. Matching was not started.

| Measure | Result |
|---|---|
| Requests, concurrency, total time | 100, 10 at a time, 102.6 s (about 1 attendee per second) |
| Complete request | p50 9,856 ms, p95 11,658 ms, p99 15,085 ms, slowest 15,085 ms |
| Status codes | 100 x 200, no errors |
| Emails | 100 `dashboard_ready`, all `sent`, 0 errors, 0 retries (`email_log`, 10:38 to 10:47 UTC with the earlier runs) |

Raw complete timings, milliseconds, sorted: 6835, 7258, 7618, 7654, 7713, 7802, 8000, 8043, 8113, 8130, 8251, 8261, 8381, 8517, 8540, 8541, 8551, 8560, 8652, 8765, 8777, 8779, 8920, 8939, 9020, 9043, 9048, 9077, 9193, 9279, 9378, 9390, 9393, 9396, 9397, 9410, 9437, 9540, 9612, 9661, 9664, 9668, 9717, 9731, 9733, 9772, 9778, 9791, 9840, 9849, 9856, 9867, 9870, 9871, 9889, 9959, 9990, 10026, 10030, 10059, 10073, 10127, 10204, 10289, 10290, 10303, 10312, 10344, 10350, 10355, 10356, 10385, 10403, 10424, 10443, 10476, 10499, 10512, 10547, 10559, 10576, 10596, 10714, 10739, 10828, 10896, 10954, 11157, 11196, 11205, 11243, 11308, 11468, 11545, 11594, 11658, 11707, 11996, 12448, 15085.

Verified attendees also get the dashboard email and have their embeddings computed in the background, which is why complete is slower here (p50 9.9 s) than in the join test (6.6 s), where the attendees were unverified. The email is sent inside the request, so the request is as slow as an SMTP send. Whether Resend is faster has not been measured.

### Cost per scored pair (NFR-4)

| Event | Pairs scored | Cost | Per pair |
|---|---|---|---|
| 300 attendees | 4,800 | $3.54 | $0.00074 |
| 1,000 attendees (best case, see above) | 24,000 | $6.84 | $0.00029 |

The 1,000 figure is low because few pairs scored 50 or more, so few were verified or explained. The 300-attendee figure is the realistic one.

### Page speed on the organizer dashboard and Home (NFR-2, staging, 2026-11-24)

NFR-2 names Home and the organizer dashboard. Measured in a logged-in Chrome tab, 6 loads per page, each load in a frame with a unique address, from one laptop outside the US. The HTML is fetched fresh and scripts and styles come from the browser cache, so these are repeat visits. The dashboard pages are for the 1,000-attendee event.

- First paint is when something first shows.
- Load is the browser's load event.
- Data ready is when the page's last data request finished, which is when the page shows its real content. The pages make 14 to 27 data requests.

| Page | First paint p50 / p95 | Load p50 / p95 | Data ready p50 / p95 |
|---|---|---|---|
| Dashboard overview | 2,636 / 3,220 ms | 1,603 / 2,066 ms | 6,858 / 8,050 ms |
| Matches | 2,324 / 2,616 ms | 1,407 / 1,624 ms | 6,988 / 7,360 ms |
| Attendees | 2,632 / 2,912 ms | 1,409 / 1,749 ms | 6,353 / 6,663 ms |
| Analytics | 2,552 / 6,136 ms | 1,239 / 1,749 ms | 5,887 / 7,606 ms |
| Events list | 1,512 / 2,408 ms | 1,756 / 2,534 ms | 3,306 / 7,091 ms |
| Home (the organizer's own) | 972 / 4,556 ms | 1,962 / 2,311 ms | 4,266 / 7,829 ms |

This does not meet the 1.5 second target. The page shell paints in 1.5 to 2.6 s, but the data takes 6 to 8 s to arrive on the dashboard pages of a 1,000-attendee event. The laptop is far from the servers and each data request pays that delay, so a user nearer would see less, but the 20 to 27 requests per page are what take the time. Home was measured for the organizer's own account, not for an attendee at load-test volume, which needs an attendee login.

### Reliability checks (NFR-5)

- Database connections: the Supabase connections chart for the hour covering the 1,000-attendee run, the matching runs and the 100-attendee test stays flat at about 21 to 27 of 60 allowed, with no spike toward the limit. Read from the chart, so approximate.
- Send errors: 0 errors in 120 emails sent by these tests, all on SMTP. The requirement is zero on Resend test addresses, which has not been run, because staging is not on Resend.
- Daily cap: all 320 emails logged on 2026-11-24 are `sent`, and none was refused by the cap. The cap's value is a secret on Vercel and was not read.

## Checklist against SRS section 7.1

| SRS line | Status |
|---|---|
| Matching within 2 minutes at 300 | **Met**: 1m59s on two cold runs |
| Matching within 5 minutes at 1,000 | **Not met**: 7.5 min best case, about 10 to 12 min estimated for a normal event. Retrieval was cut from 4.8 min to about 1.5 min by the event index. Scoring (5.4 min) is now the longest stage. |
| Zero send errors on Resend test addresses | Not run on Resend (staging is on SMTP). 0 errors in 120 emails on SMTP. |
| Spend at or under $10 (300) and $50 (1,000), cost per pair | **Met**: $3.54 and $6.84 measured; $0.00074 per pair at 300 |
| p95 page load on Home and the organizer dashboard | **Not met** on the dashboard: data ready in 6 to 8 s at 1,000 attendees. Join page server response met it (p95 1.2 s). |
| Connection and daily cap checks | No connection exhaustion (about 27 of 60 at most); no email over the cap |
| Raw timing, send errors and spend for every run | Per-run rows, stage tables, the raw complete timings and the failed early attempts are above |

### Not measured

- join p95, complete p95 and send errors at 300 and 1,000 attendees: the join limit (20 per IP per hour) stops one machine from creating them. Join took about 1.7 to 1.9 s in a sample of 3 accepted attendees. Complete and email sends were measured on SMTP with 100 attendees, above.
- Largest contentful paint and an empty-cache first visit.
- Home as an attendee at load-test volume.
- Matching coverage with realistic texts, and explanation time with a normal match count, at 1,000 attendees.
- The Resend path: complete time and send errors.
