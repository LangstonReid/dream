# The demo

"Try demo" on the landing page opens a read-only tour on sample data. It is off
unless `NEXT_PUBLIC_DEMO_ENABLED=true` (read at build time, so redeploy after
changing it).

- **Attendee card:** opens `/demo/attendee`, a sample Home built from
  `lib/demo/attendee.ts`.
- **Organizer card:** opens the real dashboard, answering from sample data in
  `lib/demo/organizer-data.ts`. It shows the events list, an event's overview
  with match suggestions and activity, Attendees, Matches, Dreams, Gives and
  Analytics.

## How the organizer demo works

It is not an account. There is no sign-in, no session and no demo user.

1. "Try demo" sets a plain cookie, `dream_demo=1`, and loads `/dashboard`.
2. While that cookie is set, `proxy.ts` answers every `/api/*` request itself
   with `lib/demo/api.ts`, from `lib/demo/organizer-data.ts`. It never reaches a
   real route. Anything the demo does not cover answers "Not part of the demo."
3. Every write (POST, PUT, PATCH, DELETE) is refused with "This is a demo.
   Nothing was changed." The one exception is signing out, which only clears the
   cookie.
4. On the page, the account provider shows a sample organizer without contacting
   Supabase (`lib/providers/auth-provider.tsx`), and the dashboard shows a "demo"
   banner. "Preview as attendee" and the account page are left out.

## Why it cannot be misused

Nothing real is on the other end:

- **No database.** No demo request reaches a route, so no row is read or written.
- **No session.** There is no token to call Supabase's own API with, so the
  direct-to-Supabase routes that make a shared real account risky do not exist.
- **No email, OpenAI, storage or payments.** Those only run from real routes.
- **The cookie grants nothing.** Someone who sets it by hand sees the same sample
  data and nothing else. A real organizer who sets it sees the sample instead of
  their own data until they clear it.
- **A test enforces it.** `lib/demo/organizer-demo.test.ts` fails if the demo's
  code imports anything that reaches Supabase, OpenAI, email, Stripe or the
  services, and checks every write is refused and every uncovered route is
  not found.

## Changing it

Add or change sample data in `lib/demo/organizer-data.ts` (typed with the real
`Event`, `Attendee`, `Match` and API types, so the compiler catches a shape that
drifts). A new screen needs its endpoints added to `lib/demo/api.ts`; load the
screen with the demo on and watch for "Not part of the demo." answers.

## A separate fix found while checking this

Auditing the earlier account-based idea found that eleven server-only database
functions were callable by anyone with the public site key.
`supabase/migrations/20261107000001_server_functions_service_role_only.sql`
locks them to the service role. It has nothing to do with the demo and belongs in
the production migration order on its own.
