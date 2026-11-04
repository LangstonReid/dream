# Go-live checklist: `next` to `main`

`main` is production at dream.inc. Nothing here happens by accident. Every box is ticked by a named person before the merge.

## A. Accounts and services (Langston)

- [ ] Supabase: staging project exists and `next` deploys against it. Production project has Point-in-Time Recovery on and a manual backup taken the day of the merge.
- [ ] Resend: account created, `dream.inc` domain verified (SPF, DKIM, DMARC), API key in Vercel as `RESEND_API_KEY`, webhook created for `email.bounced`, `email.complained`, `email.delivered`, `email.failed` pointing at `https://dream.inc/api/email/resend-webhook`, its signing secret in `RESEND_WEBHOOK_SECRET`.
- [ ] Gmail app password revoked; `SMTP_*` variables removed from Vercel.
- [ ] Email over SMTP (instead of Resend): `EMAIL_PROVIDER=smtp`, `SMTP_USER` and `SMTP_PASSWORD` (a Google Workspace app password) set in Vercel, `EMAIL_FROM` is the mailbox or one of its "Send mail as" aliases, `EMAIL_DAILY_CAP` set to the mailbox limit (about 2,000 a day). SPF, DKIM and DMARC for `dream.inc` are set in Google Admin. There is no bounce webhook over SMTP. An address the server refuses outright (5.1.1 to 5.1.3) is recorded as a bounce when the send fails; bounces that come back later arrive as mail in the mailbox and are not recorded. The Resend items above and the line about revoking the Gmail app password then do not apply.
- [ ] Google sign-in: provider enabled in Supabase with a Google OAuth client for this environment; Site URL is the app's address; `https://<app address>/auth/callback` is in Supabase's allowed redirect URLs and in the Google client's authorized redirect URIs (Supabase's own callback). Until the Google app is published, only listed test users can sign in.
- [ ] Migrations `20261027000001` then `20261027000002` applied before the code that ships Google sign-in is deployed. This is a hard gate: if the code goes first, the old signup trigger makes every Google sign-up an organizer.
- [ ] Upstash Redis created, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel.
- [ ] Stripe webhook endpoint `https://dream.inc/api/stripe/webhook` with `payment_intent.succeeded`, `setup_intent.succeeded`, `payment_intent.payment_failed`; secret in `STRIPE_WEBHOOK_SECRET`.
- [ ] OpenAI: usage limit set on the key; key in `OPENAI_API_KEY`.
- [ ] `CRON_SECRET` set (32+ random characters). Vercel Pro plan (the matching cron is every minute; Hobby crons run once a day).
- [ ] Migrations `20261102000001` to `20261102000003` (organizations, member access, write guards), `20261103000001` (organizer profile), `20261104000001` and `20261104000002` (notifications, email log key) applied in order before the code that uses them. All additive. `20261102000001` redefines `handle_new_user()` and keeps the Google guard from `20261027000001`.
- [ ] GitHub: token used for automation revoked and replaced; `main` protected (PR required, CI required, no force push). CI workflow pushed (needs the `workflow` scope, or push it from a laptop).
- [ ] Sentry (optional): DSN in `SENTRY_DSN` once the SDK is added.

## B. Data reconciliation (developer)

- [ ] `supabase db pull` against production, diff against `pnpm db:replay` output, write a forward migration for any drift. Known: the `payments` table, four legacy tables with RLS off (`profiles`, `submissions`, `match_reasons`, `event_organizers`): export and drop.
- [ ] Confirm the nine unpaid `active` events were set to `draft` by `20260918000004` and none were real.
- [ ] Confirm `people` backfill: `select count(*) from people` equals `select count(distinct lower(email)) from event_attendees`.
- [ ] The August 23 stuck matching run is `failed` or `completed` after `recover_stuck_matching_runs` ran once.

## C. Verification on staging (developer + Langston)

- [ ] `docs/local-run.md` section 5 walked end to end on the staging URL, real inbox.
- [ ] Load test rows filled in `docs/load-tests.md` for 300 and 1,000 attendees.
- [ ] An organizer invites an attendee whose email is already an organizer: they get one auth user, see `/choose`, and can switch both ways.
- [ ] An old `?token=` link from a pre-`next` email opens, sets the cookie, signs the person in, and redirects to `/home/events/<id>`.
- [ ] Unsubscribe link in a match email works once; a second click says already done. Gmail shows its own unsubscribe control (List-Unsubscribe headers).
- [ ] The Vercel Crons tab lists `/api/cron/organizer-digest` (daily 15:00 UTC) and `/api/cron/organizer-weekly` (Mondays 15:00 UTC). Call each once with `Authorization: Bearer <CRON_SECRET>`: JSON with `success: true`; a second call sends nothing; without the header it returns 401.
- [ ] Organizer emails (an attendee finishes onboarding, a match is accepted, daily digest, weekly summary) arrive once per organizer who has them on. "Stop these emails" turns all four off and the account page's Notifications section can turn them back on.
- [ ] Organizer account page (`/dashboard/account`): profile saves and shows on the attendee event page, password change, signed-in devices, plan and billing.
- [ ] `/api/health` returns 200 with every integration `true`.
- [ ] `pnpm check` and `pnpm build` green on the merge commit.

## D. The merge

- [ ] Open a PR from `next` to `main` titled with the date. Description links this checklist with every box ticked.
- [ ] Merge. Watch the Vercel deploy. Hit `/api/health` on dream.inc.
- [ ] Send yourself an invite from a production event and complete it. Check the Resend dashboard for the delivered email.
- [ ] Watch Supabase logs and Vercel function errors for the first hour.

## E. Rollback

Vercel: promote the previous production deployment (one click). Database: the migrations on `next` are additive except `20260918000006` (moves demographics into `attendee_demographics` and drops three columns) and `20260918000002` (drops a token policy); neither breaks the old code's reads. If a rollback is needed after those ran, the old deployment works without demographics until a forward fix.

The matching migrations `20261030000001` to `20261030000007` are also additive, with two things to clean up on a rollback. `...05` adds the `explaining` run stage: the old cron does not finish a run in it, and the unique active-run index blocks a new run, so set any run still `explaining` to `completed` or `failed` first. `...07` drops the policy that let event managers insert runs and adds a guard trigger on `ai_budget_cents` and `ai_spend_cents`: the old code inserts runs with the organizer's session, so recreate that policy from `20260720000001` (or deploy the new code) before rolling back.
