# Dream: rules for anyone (human or agent) working in this repo

Dream (dream.inc) matches event and community attendees by what they want ("dreams") and what they can offer ("gives"), then introduces the two people who can help each other. Organizers run events; attendees join through invites. This file is the contract every change is held to. Read it before touching code.

## Branches

- `main` is production. Nothing lands on `main` except a reviewed merge from `next`.
- `next` is the integration branch for the current rebuild. All work goes to `next` through pull requests.
- One PR per concern. A PR that touches security, a schema, and copy at once will be split before review.
- Every PR description states: what changed, why, how it was tested, and what a reviewer should click to verify.

## Before every commit

```
pnpm typecheck   # tsc --noEmit, must be clean
pnpm lint        # biome check, must be clean
pnpm test        # vitest, must pass
pnpm check:copy  # banned-string grep, must find nothing
```

CI runs the same four on every PR to `next`. A red check blocks merge.

## Schema changes

- Every schema change is a file in `supabase/migrations/` committed in the same PR as the code that needs it. Never run SQL by hand in the Supabase dashboard.
- Migrations are additive and reversible where possible. Destructive changes (drops, renames) ship in two steps: add the new thing and dual-write, then drop the old thing in a later PR once the code no longer reads it.
- After any migration, regenerate `types/database.ts` with `pnpm db:types` and commit it.
- Row Level Security is on for every table. A new table without RLS policies does not merge.

## Copy and language

These rules apply to every user-facing string, email template, error message, and generated prompt example.

- No em dashes. Use a comma, a period, or a colon.
- Never say "AI", "algorithm", "machine learning", "model", or "powered by" in anything a user sees. The matching is invisible. Say "suggested", "matched", "introduced".
- Banned words in product copy: seamless, leverage, empower, unlock (as a verb), journey, delve, robust, cutting-edge.
- Vocabulary: the person offering is the **dream maker**; the person asking is the **dream catcher**. Never "giver", "receiver", "user".
- Sentence case for labels, chips, buttons, and headings. No Title Case.
- Attendees see the organizer's brand during invite and onboarding, and Dream's brand after they finish. Organizers never see attendee data from other organizers' events.
- All strings live in the string tables under `lib/copy/`. No inline copy in components.

`pnpm check:copy` enforces the first three rules mechanically.

## Brand tokens

One token set in `app/globals.css`. Components use tokens, never literal colours.

- Paper `#F9F6F1`, ink `#1B1517`, ink-2 `#4A3F42`, mute `#857876`, line `#DDD3CC`.
- Dream purple `#5B3BE8` (actions, focus rings), deep `#4A2FC4` (hover).
- Roles: dream catcher royal purple `#6B3FA0`, dream maker teal `#2A9D8F`.
- Type: Bodoni Moda for display (headlines, names, event titles only), Instrument Sans for everything else.
- Motion: 200 to 300ms standard ease; `cubic-bezier(0.34, 1.56, 0.64, 1)` only for marked spring moments. Every animation renders its final frame under `prefers-reduced-motion`.
- Cards have 0px radius. Buttons and pills are rounded. Tiles (content blocks) use 8px.

Per-event organizer theming applies only to the invite, welcome page, onboarding steps, and completion screen. Everything under `/home` is Dream-branded.

## Security defaults

- Attendee identity comes from the Supabase session via `requirePerson()` (`lib/auth/person.ts`), which resolves the `people` row. The per-event attendee cookie is honoured for one more release through `findAttendeeBySession` fallback in `lib/auth/attendee.ts`. `?token=` is accepted only on the invite landing and session-exchange routes, where it is exchanged and never echoed into a new URL.
- One person per email. `people.email` is unique and lowercased; the `event_attendees` insert trigger attaches every new row to the existing person. Attendee auth users carry `user_metadata.kind = "attendee"` and get no `users_profiles` row.
- Every API route starts with one of `requirePerson()`, `requireOrganizer(eventId)`, `requireSuperAdmin()`, or `requireCronSecret()` from `lib/auth/`. No copy-pasted auth blocks.
- Every request body and query is parsed with Zod before use.
- Contact details (email, phone) are returned only for matches in `unlocked` status, which requires both sides to have accepted.
- Every dynamic string interpolated into email HTML goes through `escapeHtml`.
- Responses to sign-in and password-reset requests are identical for known and unknown emails.
- Rate limits on every unauthenticated route that sends email or calls OpenAI.

## Matching

- Embeddings are computed when onboarding completes (`lib/ai-matching/embed.ts`, in `after()`), never on the request path. The run's embedding stage is only a catch-up for anything that missed.
- Retrieval is one SQL call, `retrieve_matching_candidates`, which searches the event's own Gives exactly. It does not use the shared HNSW index, because that index returns the nearest vectors across every event and drops candidates once many events share it. Never a JavaScript loop over embeddings.
- Scoring claims batches from `matching_run_candidates` with `FOR UPDATE SKIP LOCKED` and runs several batches concurrently. One batch is one Dream with all of its candidates, scored in one model call. A batch makes two database calls: `claim_matching_batch` (the pairs, their cached scores and the run's spend) and `finish_matching_batch` (spend, suggestions, score cache and candidate states in one transaction). The organizer's "start" request does up to 240 seconds of work inline; the every-minute cron recovers stuck runs and finishes the rest.
- Every score is persisted in `matching_scores` keyed by text hash, model and prompt version. A pair is re-scored only when its text changed.
- One OpenAI client, `lib/clients/openai.ts`, with a timeout and one retry. Model names are constants in `lib/ai/models.ts`, never inline.
- Every OpenAI call in the matcher goes through `recordUsage` (`lib/ai-matching/cost.ts`), which writes `ai_usage_log` and `events.ai_spend_cents`. `assertBudget` stops a run once `ai_budget_cents` is reached; the default is fixed and not organizer-editable.
- Any attendee-written text sent to a model is wrapped as untrusted data inside a JSON payload, as `lib/ai-matching/prompts.ts` already does.

## Email

- One transport, `lib/email/_transport.ts`, on Resend. No SMTP, no per-message transporters.
- Invite and onboarding emails are in the organizer's voice (`events.sender_name`, `events.reply_to`). Post-join emails are from "Dream for {Event}".
- Every lifecycle email carries `List-Unsubscribe` headers and a footer link. `orchestrateEmailSend` skips lifecycle types when `event_attendees.email_opt_out_at` is set and every type when `email_bounced_at` is set. Sign-in and invite emails ignore opt-out.
- The Resend webhook at `/api/email/resend-webhook` sets `email_bounced_at` on hard bounces and complaints. Dedup checks use `SENT_STATUSES` (`sent` or `delivered`), never the literal `sent`.
- Every cron checks `email_log` before doing any model or email work, and scans only events from the last seven days.

## Working with an agent

If you are Claude Code or another agent: work on one PR at a time, run the four checks before committing, write the PR description as described above, and stop to ask when a change would touch `main`, production env vars, or any table's RLS policy in a way that widens access. Do not add a dependency without saying why in the PR. Do not invent a brand colour, a font, or a word for something this file already names.
