# Operations

Measured on staging on 2026-11-24 unless marked estimate. Load test detail is in `docs/load-tests.md`; the account and cutover checklist is in `docs/go-live.md`.

| Asked | Status | Where |
|---|---|---|
| Load tests at 300 and 1,000 attendees | Done. 300 attendees meet the 2 minute target (1m59s). 1,000 attendees do not meet 5 minutes (7.5 minutes best case). | `docs/load-tests.md` |
| Acceptance evidence | 3 of 4 shown. The 40 real accepted matches need a copy of production data. | 1 |
| Production go-live walkthrough | Written. After staging is approved, SprintX prepares the production database and ships `next` to `main` in one pull request. Rollback: database compatibility checked. | 2 |
| Rate limiting, Upstash | Specified. Staging reports `upstash: true`. One health check fix is open. | 3 |
| Email: Resend and SMTP | Explained. Staging is on SMTP. | 4 |
| Matcher documentation | Written. | 5 |
| Operating cost | Written. | 6 |
| Capacity plan | Written. | 7 |

## 1. Acceptance evidence

| Line | Evidence |
|---|---|
| 19 ready cannot start a run, 20 can | Recording on the "Readiness check" event: 19 of 20 ready, button disabled, server answers HTTP 422 "Matching opens when 20 people are ready"; then 20 of 20, button enabled |
| A third run within 7 days is refused | Same event: two completed run records, page shows 0 of 2 runs left with the next date, server refuses. The records were inserted directly to avoid spending credit; the rule reads completed runs in the last 7 days. |
| A failed run does not use one of the 2 | Same event: three failed run records leave 2 of 2 runs left. The 1,000-attendee event has 4 real failed runs and shows 1 of 2 left. |
| The 40 real accepted matches still appear | Pending: needs a copy of production data |

Recording: add link here.

## 2. Production go-live

Plan: once staging is approved, SprintX prepares the production database (backup, then the migrations in order) and moves the code from staging to production in one pull request, `next` to `main`. We can walk through each step below on a call.

The full checklist is `docs/go-live.md` (A accounts, B data, C staging checks, D merge, E rollback). On top of it:

| Step | What |
|---|---|
| Production database | The existing Supabase project `dream`, separate from `dream-staging`. Before the cutover: take a manual backup, confirm Point-in-Time Recovery is on, and rehearse the migrations on a copy. |
| Google sign-in | Done in the Google account that owns sign-in: create a Google OAuth client for production, add the production project's callback (`https://<project ref>.supabase.co/auth/v1/callback`) as an authorized redirect URI, and enable the Google provider in the `dream` project. Same setup as staging; steps in `docs/go-live.md` A. |
| Migrations | Apply every migration after the last one production has, in filename order, before the new code deploys (Google sign-in needs `20261027000001` and `20261027000002` first, see `docs/go-live.md` A). `next` has 100 migrations and `main` had 54 when last checked; the last on `next` is `20261227000002`. |
| Variables | Everything in `docs/go-live.md` A, plus a separate `OPENAI_API_KEY` for production with a spend limit. `OPENAI_DISABLED=true` switches all model calls off. |
| Deploy | Merge `next` to `main`; watch the Vercel deploy; call `/api/health`. |
| Smoke tests | `/api/health` is 200 with every integration `true`; Google and password sign-in; an organizer creates an event and invites someone; the attendee finishes onboarding and the email arrives; matching on a small event with 20 ready attendees completes; a call to the suggest dreams and gives routes without an attendee token returns 401; the cron list shows the daily and weekly jobs. |
| Go or no-go | Go when every smoke test passes and the first hour of Supabase and Vercel logs shows no errors. A named person decides. |
| Rollback | Promote the previous Vercel deployment. Database compatibility checked on 2026-11-24: the 22 database functions called by the previous release (`a570d1e`) all exist with the same arguments, and the migrations since then only add columns and functions. Before rolling back, set any run still `explaining` to `failed` (see `docs/go-live.md` E). A rolled-back build also loses the large-event fixes, so 1,000-attendee retrieval would time out again. |

Matching migrations added since the last go-live update:

| Migration | What |
|---|---|
| `20261116000001`, `20261116000002` | one call per dream: `claim_matching_batch`, `finish_matching_batch` |
| `20261116000003` | default spend cap raised to $60 per run |
| `20261124000001` | one retrieval per run at a time |
| `20261124000002` | retrieval in slices; adds `matching_runs.retrieval_cursor` |
| `20261124000003` | superseded by `20261124000004` |
| `20261124000004`, `20261124000005` | event index with an exact check |
| `20261227000001`, `20261227000002` | default spend cap raised to $200, then lowered to $50 per run |

## 3. Rate limiting (Upstash)

Without Upstash, each server instance counts the limits on its own. With it, all instances share one count.

| Setting | Value |
|---|---|
| Variables | `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, in the Vercel environment the site deploys from |
| Database | one Upstash Redis database, in the region of the Vercel functions |
| Check | `GET /api/health` shows `integrations.upstash: true`. Staging does. |
| Open fix | the health check tests the URL only, not the token. It should require both. |

| Limit | Value |
|---|---|
| Public join | 20 attempts per IP per hour; 10 per email per hour |
| Attendee routes that call OpenAI | 60 per IP per hour, 30 per attendee per hour |

Attendees on one venue Wi-Fi share an IP address, so only 20 of them can join in an hour. Decision needed: whether to raise this limit.

## 4. Email

- Two transports are in the app, chosen by `EMAIL_PROVIDER`: `resend` (the default) or `smtp` (nodemailer). To switch, set the variable and redeploy. The SMTP provider was added back in commit `8219eb3` on 2026-11-04.
- Why SMTP is on: the project sent email over SMTP (nodemailer) from the start, and that sender had built trust with Gmail. After the switch to Resend, invites, onboarding-complete emails and the others did not arrive when sent; sent again, both copies arrived. On checking, nothing was queued in Resend and DKIM was fine. Gmail was holding the mail because the Resend sender had no trust history yet. SMTP was put back.
- Staging is on SMTP (`/api/health` shows `emailProvider: smtp`). To use Resend, set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET` and redeploy.
- Daily cap: `EMAIL_DAILY_CAP` sets the most emails sent per UTC day, on either transport. It is 2,000 on staging, the daily limit of the SMTP mailbox. Bulk sends (invites, reminders, follow-ups, reach-out) stop at the cap and are logged as `daily_cap_reached`. Sign-in links are never held back. The count includes every email the account sent that day. If the variable is not set there is no cap. With Resend, set it to the plan's daily limit.
- Measured on SMTP: 120 emails, all sent, 0 errors, 0 retries. The complete request takes 9.9 s at p50 because the email is sent inside it.
- The zero-errors check on Resend test addresses (SRS NFR-5) has not been run, because staging is not on Resend.

## 5. How the matcher works

A run starts when an organizer presses Find Matches, and works in six steps.

| Step | What happens | Model or method |
|---|---|---|
| 1. Embed | When an attendee finishes onboarding, each dream and give becomes a vector, in the background. A run only embeds what is missing. | `text-embedding-3-small` |
| 2. Retrieve | For each dream, the 8 nearest gives in the same event (never the person's own) by cosine similarity, re-ranked 0.85 similarity, 0.10 shared tags, 0.05 same category. Pairs already suggested or matched are skipped. | pgvector, SQL |
| 3. Score | One call per dream scores all its candidates from 0 to 100 (prompt `holistic-v6`). Scores are saved by text, model and prompt, so a pair is scored again only when its text changes. | `gpt-6.1-terra` |
| 4. Verify | Pairs scoring 50 or more get a compatibility check (`compatibility-v1`). Pairs that fail are dropped. | `gpt-6.1-terra` |
| 5. Balance | Pairs below the event's strictness are held back: strictest 75 (default), middle 60, loosest 50. Each person keeps 3 to 7, mutual pairs first. Pairs pulled in to reach 3 carry a label. | no model |
| 6. Explain | One or two plain sentences and one thing to talk about, for each match shown, about 8 per call. | `gpt-6-luna` |

Score bands: 90 to 100 excellent, 75 to 89 strong, 60 to 74 workable, 50 to 59 borderline. Below 50 is not stored.

Pairs scored = dreams x 8. The organizer sets how many dreams and gives each attendee is asked for (1 to 3). The server accepts up to 10 per side, so a cost estimate must use the organizer's setting.

Retrieval for large events. Events with 1,500 or more gives use a temporary index built for that event and dropped after each call. Each call checks it against exact search on 25 dreams and falls back to exact search when it finds under 98% of the exact top 8 or under 90% of the exact top 32. Smaller events use exact search. Exact search took 4.8 minutes at 1,000 attendees with 3 dreams each. With the index, retrieval took about 1.5 minutes, and that included one slice that failed the check and fell back to exact search (55 s); the two slices that passed took about 10 to 16 s each.

Limits

| Rule | Value |
|---|---|
| To start a run | 20 ready attendees: finished onboarding, verified email, at least one dream and one give |
| Runs | 2 completed runs per rolling 7 days; failed runs do not count |
| Spend per run | cap of $50 (`ai_budget_cents` 5000); a run that reaches it stops and does not count |
| Prices used | terra $1 input, $5 output, $0.05 cached input per million tokens; luna $0.10, $0.50, $0.01; embeddings $0.02 |

## 6. Operating cost

OpenAI cost per matching run, at 2 dreams per attendee.

| Attendees | Dreams | Pairs scored | Cost per run | Basis |
|---|---|---|---|---|
| 100 | 200 | 1,600 | about $1.18 | estimate, pairs x $0.00074 |
| 300 | 600 | 4,800 | $3.54 | measured, two runs ($3.54, $3.55) |
| 1,000 | 2,000 | 16,000 | about $11.80 | estimate, pairs x $0.00074 |
| 1,000 at 3 dreams | 3,000 | 24,000 | about $17.70 | estimate, pairs x $0.00074 |

- Cost per scored pair: $0.00074 (300 attendees, $3.54 for 4,800 pairs).
- Where it goes at 300 attendees: scoring $1.61 (45%), verification $1.87 (53%), explanations $0.05 (1%).
- Embeddings are negligible: $0.01 for 6,000 texts.
- The 1,000-attendee run measured $6.84 for 24,000 pairs ($0.00029 per pair), but its test texts matched poorly, so few pairs were verified or explained. Use the estimates above for a normal event.
- Reruns are cheaper. A pair is scored again only when its text changes. An event can run twice in any 7 days.
- Targets (SRS NFR-4): $10 or less at 300 and $50 or less at 1,000. Both hold: $3.54 against $10 at 300, and an estimated $11.80 to $17.70 against $50 at 1,000.

Other model calls. Besides matching, short suggestion and rewording routes call `gpt-6-luna`; moderation of attendee text is free. Measured on staging, 5 calls each:

| Route | Input tokens | Output tokens | Cost per call |
|---|---|---|---|
| Suggest dreams | 123 | about 102 | $0.000063 |
| Suggest gives | 142 | about 98 | $0.000063 |
| Suggest tags | 205 | about 58 | $0.000049 |
| Sharpen (reword) | about 219 | about 22 | $0.000033 |

1,000 such calls cost $0.03 to $0.06, and 100,000 cost $3 to $6. Six more routes use the same model and were not measured: the match "why", intro messages, email drafts, rephrase, customization, and the wording of emails. These calls are not recorded in the spend counter (`ai_usage_log`), which covers matching only. The OpenAI dashboard shows every call on the key, so it shows more than the counter.

Database compute, from the Supabase dashboard: Micro $0.01344 per hour, Large $0.1517 per hour. Micro ran the 300-attendee event in 1m59s. A 1,000-attendee event ran in 7.5 minutes on Micro. Large has not been measured with the current code. Email and hosting are billed by plan and are not priced here.

## 7. Capacity plan

Scale: about 100 organizers and 10,000 attendees, which is about 100 attendees per organizer. Supabase and Vercel are on the Pro plan. Sizes are from the staging database; the match rate is from the 300-attendee event.

### What each part needs

| Part | Need at 10,000 attendees | Plan or limit | Basis |
|---|---|---|---|
| Database storage | about 1.3 to 1.7 GB in use | Supabase Pro disk: 8 GB, which grows automatically. Enough. | estimate, table below |
| Database compute | A 300-attendee run took 1m59s and a 1,000-attendee run 7.5 minutes on Micro (1 GB RAM, shared cores). Events matching at the same time share those cores. | Micro meets the 300-attendee target; at 1,000 attendees it takes 7.5 minutes. Large (8 GB RAM, 2 dedicated cores, $0.1517 per hour) is the next size up for 1,000-attendee events and for events matching at the same time. It has not been measured with the current code. | measured, recommendation |
| Database connections | 21 to 27 of 60 during a 1,000-attendee run | Micro allows 60 | measured |
| Email | Up to 3 emails per attendee at onboarding (invitation, dashboard ready, account link), so up to about 3,000 for a 1,000-attendee event, plus a match email per accepted match and reminders. | A Resend plan with a daily limit of at least 3,000 for a 1,000-attendee event, with `EMAIL_DAILY_CAP` set to it. An SMTP mailbox allows 2,000 a day, which is below a 1,000-attendee event's busiest day. | estimate |
| OpenAI | A 1,000-attendee run used 8.2 million input tokens in 5.4 minutes (about 1.5 million a minute) and about 9 requests a second. Two events matching at once double that. About $118 for a full pass over 10,000 attendees (section 6). | A usage tier that allows at least 1.5 million input tokens a minute and 9 requests a second for each event matching at once, a spend limit on each key, and a separate production key | measured, estimate |
| Hosting | Matching runs every minute from a cron, and each matching request can run up to 300 seconds. | Vercel Pro. Function usage at 10,000 attendees has not been measured. | measured |
| Rate limiting | Shared across server instances | An Upstash Redis database in the region of the functions (section 3) | in place on staging |
| Spend control | Per-run cap of $50 | `ai_budget_cents`, 5000 by default | in place |

### Storage per attendee

From the staging table sizes, which include indexes. An attendee has 3 dreams and 3 gives (6 embeddings); with 2 each, embeddings are 4 per attendee.

| Table | Rows | Size | Per row | Per attendee | At 10,000 |
|---|---|---|---|---|---|
| `matching_embeddings` | 7,880 | 132 MB | 17.2 KB | 103 KB (69 KB at 2 + 2) | 1.0 GB (0.7 GB) |
| `match_suggestions` | 4,343 | 14 MB | 3.3 KB | 32 KB (9.7 per attendee) | 320 MB |
| `matching_run_candidates` | 155,332 | 104 MB | 0.69 KB | 11 KB per run (16 rows) | 110 MB per run, removed after 30 days |
| `matching_scores` | 29,098 | 17 MB | 0.6 KB | 10 KB per run, kept as a cache | 96 MB per full pass |
| `email_log` | 516 | 768 kB | 1.5 KB | 4.5 KB (3 emails) | 45 MB |
| `event_attendees`, `dreams`, `gives` | 1,524 / 4,147 / 4,146 | 1.4 + 1.7 + 1.7 MB | 0.9 + 0.4 KB | 3.5 KB | 35 MB |
| `ai_usage_log` | 48,117 | 13 MB | 0.27 KB | 1.1 KB per run | 11 MB per run |
| Total in use | | | | | about 1.3 to 1.7 GB |

The match rate for suggestions is the 300-attendee event's (2,916 saved for 301 attendees). The 1,000-attendee test event matched poorly, so it is not used here.

### Steps that need the account owner's sign-in

| Account | Step |
|---|---|
| Supabase | Choose the production compute size; turn on Point-in-Time Recovery; take the backup before the cutover |
| Vercel | Production environment variables; the Pro plan (in place) |
| Resend | Create the account and choose a plan; verify the domain (SPF, DKIM, DMARC); API key and webhook; set `EMAIL_DAILY_CAP` to the plan's daily limit |
| OpenAI | Choose a usage tier and its limits; create a separate production key with a spend limit |
| Upstash | Create the Redis database; add the two variables in Vercel |
| Google | Create the OAuth client for production and enable the provider in Supabase |
| Stripe | The production webhook endpoint and its secret |

