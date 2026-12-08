# Run Dream locally

For anyone picking up the `next` branch, including the SprintX team. Fifteen minutes from clone to a working attendee flow.

## 1. Tools

- Node 22 and pnpm 10 (`corepack enable && corepack prepare pnpm@10 --activate`).
- A Supabase project you can point at. Staging is the shared one; a personal free project works too. You need its URL, publishable key and secret key from Project settings > API.

No Docker is required. Types are generated from any Postgres URL with `pnpm db:types`.

## 2. Install and configure

```bash
git clone git@github.com:LangstonReid/dream.git
cd dream && git checkout next
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Needed for | Without it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`, `SUPABASE_SECRET_KEY` | everything | the app refuses to boot, on purpose |
| `NEXT_PUBLIC_APP_URL` | links in emails, sign-in links | set to `http://localhost:3000` |
| `OPENAI_API_KEY` | matching, phrasing, suggestions | those features fail with a clear message; onboarding still completes |
| `RESEND_API_KEY` (or `SMTP_USER` and `SMTP_PASSWORD` with `EMAIL_PROVIDER=smtp`) | sending email | emails are printed to the terminal as `[email:dry-run]` lines, including the sign-in links, which is the easiest way to test the account flow |
| `STRIPE_*` | organizer payments | activation fails; use coupon `DREAMFREE` on staging instead |
| `CRON_SECRET` | scheduled routes | crons run unauthenticated in development only |
| `UPSTASH_*` | rate limits | in-memory limits per process |

## 3. Database

If the Supabase project is fresh:

```bash
npx supabase link --project-ref <ref>
npx supabase db push            # applies supabase/migrations in order
psql "$DATABASE_URL" -f supabase/seed.sql   # optional: organizer@example.com and one draft event
```

If it is staging, the schema is already there. Never run SQL by hand in the dashboard; write a migration.

To check the whole migration set replays cleanly on a scratch Postgres (this is what CI should do too):

```bash
PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres pnpm db:replay
```

## 4. Run

```bash
pnpm dev          # http://localhost:3000
```

## 5. Walk the product

Organizer side:

1. `/sign-in` with an organizer account (create one at `/register` if the project is fresh).
2. Create an event, activate it (coupon `DREAMFREE`), add an attendee with your own email, send the invite.

Attendee side (the part that is new on `next`):

3. Open the invite link from the terminal (`[email:dry-run] ... ` shows it) or your inbox. You land on the "You're invited" page with the harp, then onboarding.
4. Finish. You are signed in to Dream without a password; the handoff plays once; you land on `/home` with the event as your first stub.
5. Sign out, go to `/sign-in`, enter the same email. You get a create-password link (in the terminal). Open it, set a password, land on Home.
6. Sign in again with the password. The field slides in under the email.
7. `/join` with a new email creates an account with no events.

Matching:

8. Matching needs 20 ready attendees (onboarded, verified email, at least one Dream and one Give), so two is not enough. Add them with `node scripts/load/simulate-onboarding.mjs --base http://localhost:3000 --event <eventId> --count 20`, which uses `@example.com` addresses. In the organizer dashboard press "Start matching". Progress appears immediately; the every-minute cron finishes anything left (`curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/ai-matching` runs a tick by hand).
9. Accept a suggestion as the organizer, then accept on both attendee Homes. Contact details unlock only after both accept.

## 6. Before you push

```bash
pnpm check        # typecheck + lint + test + copy rules
pnpm build
```

All four must pass. `pnpm check:copy` fails on em dashes and "AI" language in user-facing strings; that is intentional, see CLAUDE.md.

## Health

`GET /api/health` reports database reachability and which integrations are configured (booleans only).
