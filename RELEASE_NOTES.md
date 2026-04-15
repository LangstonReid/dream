# Release Notes — Dream

## Version 1.1.0 — April 8, 2026

### Overview

This release turns the v1.0.0 platform from a manual matching tool into a complete event lifecycle product. It introduces a strict match state machine, a full transactional email pipeline, comprehensive audit logging, per-event analytics, an attendee-side dashboard for accepting matches and revealing contact info, and dozens of UX improvements across the organizer surface based on review feedback. Three of the v1.0.0 known limitations are now resolved.

---

### New Features

#### Match State Machine
- Introduced a strict server-enforced lifecycle: **pending → notified → accepted → unlocked** with **declined** and **deleted** as terminal branches
- Every transition is gated by `canTransition()` rules; invalid jumps are refused with a structured error
- Per-state timestamp columns (`notified_at`, `responded_at`, `unlocked_at`) recorded on each transition
- Receivers — not organizers — own the `notified → accepted` transition; the accept call automatically chains to `unlocked` so contact info reveals atomically
- New `unlocked` status added to the matches table via migration with backfill of any pre-existing `accepted` rows that already had `unlocked_at` set
- Admins can transition any match to `deleted` from any state; the deletion is logged in `activity_log`

#### Transactional Email Pipeline
- Six lifecycle email templates: **match notification**, **contact reveal**, **celebratory follow-up**, **match deletion**, **match reminder**, and **dashboard ready** (post-onboarding)
- Single `orchestrateEmailSend` helper handles every send: dedup against `email_log`, template dispatch, persisted success/failure status, and structured error reporting — no email send anywhere in the codebase bypasses logging
- Re-notification is rate-limited to once per 24 hours per match, enforced by querying successful `email_log` entries (failed attempts do not consume the slot)
- Failed sends are persisted to `email_log` with `status='failed'` and surfaced in the admin Match Detail UI as a per-row email status badge with a retry button
- Manual resend route lets organizers retry any failed lifecycle email for a specific match
- New cron route (`/api/cron/match-reminders`, `Authorization: Bearer ${CRON_SECRET}`) sends one-time reminder emails for matches sitting in `notified` longer than the configured window (`MATCH_REMINDER_DAYS`, default 3)

#### Per-Event Analytics & Activity Feed
- New "Activity" sidebar destination per event (`/dashboard/events/[id]/activity`) showing engagement counts and the live activity feed
- Four engagement stat cards on the event detail page: **Invites Sent**, **Matches Created**, **Contact Reveals**, **Acceptances** — refreshed every 10 seconds via TanStack polling
- Filterable activity feed per event (`All / New Signups / Match Created / Match Accepted / Contact Revealed`) backed by `activity_log`, surviving page refreshes
- Cross-event "Recent Activity" widget on the organizer home dashboard aggregating the latest 50 entries across all of an organizer's events, with deep-link pills back to each event
- Super-admin platform-wide activity widget at `/admin` rebuilt to use TanStack polling and surface real error states; previously it was a one-shot fetch with silent error swallowing

#### Comprehensive Audit Logging
- Schema migration made `activity_log.user_id` nullable and added `activity_log.attendee_id` (FK to `event_attendees`) so attendee actions are first-class log entries with their real identity, not impersonated by the organizer
- Same treatment for `email_log` so attendee-side recipients (invites, dashboard, lifecycle emails) carry their actual `attendee_id`
- `event_id` made nullable on `activity_log` with a `SET NULL` cascade so audit rows survive event deletion
- Canonical `ACTIVITY_ACTIONS` constant exposes 19 typed action names; every state-mutating route now writes a log entry with the right actor + action constant
- Routes covered: event create / update / delete / activate / archive, attendee invite / bulk invite / resend / delete, match create / AI accept / notify / delete / accept / decline, suggestion deny, profile update, contact reveal, attendee onboarding completion, Stripe webhook activation
- Service-level guard rejects any `logActivity` call missing `eventId` to prevent silent NULL inserts that would disappear from per-event feeds

#### Attendee Dashboard & Profile Editing
- New attendee event dashboard at `/event/[id]/dashboard?token=...` showing the attendee's profile, dreams + gives, and active matches
- Attendees can edit their own profile (full name, occupation, personal link, photo) via a token-authenticated PATCH endpoint and a dedicated edit modal
- Match cards on the attendee dashboard surface **Accept** and **Decline** buttons in the `notified` state; identity stays masked until the receiver accepts and the match transitions to `unlocked`
- "My Dreams & Gives" widget on the attendee dashboard collapsed by default with a single header (`My Dreams (3) & Gives (3)`) that expands to readable block cards
- "Your Matches" section gains four toggleable filter pills: **I am Receiving**, **I am Giving**, **Most Recent**, **Oldest to Newest** (role filters stack with sort)

#### Event Archive
- New `archiveEvent` service + `/api/events/[id]/archive` endpoint flips an event's status to `archived`
- Archive button + amber confirmation modal added to the event detail page (visible only when status is `active`)
- Write blockers added to five state-mutating routes (`add attendee`, `bulk invite`, `create match`, `accept AI suggestion`, `complete onboarding`) — they refuse with HTTP 422 and a clear error message when the event is archived
- Read paths remain open: archived events still load on the attendee dashboard and the organizer admin surfaces show full historical analytics

#### Organizer UX Improvements
- **Live Event Preview** in the Create Event modal: as the organizer types, a side panel renders exactly what attendees will see, with empty-state filler text and a faded sample image. Optimized via `useWatch` so only the preview re-renders on keystrokes (form inputs stay stable)
- **Sidebar event auto-sync:** clicking an event from the overview page now also updates the sidebar dropdown via a `usePathname` effect — no more sidebar showing the wrong event after navigation
- **Profile button** added to the attendee-facing event dashboard with an inline edit modal (replacing the previously read-only profile widget)
- **Manage button** on each event card on the overview page styled as a proper orange CTA
- **Search expansion:** the Match Panel search bar now matches against name, email, and keywords inside dreams and gives — not just first/last name
- **Search bars on Giver/Receiver pickers** in the manual match creation flow (case-insensitive name + email filter)
- **Attendee delete confirmation modal** replaces the inline confirm; explicit "this action cannot be undone" copy
- **Block/card display for Give and Dream selection** in the manual match flow — full descriptions visible, no more 60-character truncation
- **AI Suggestions as default** on Create Match: clicking the button opens AI suggestions first, with a "Manual Matching" escape hatch at the bottom

#### Super Admin Cross-Tenant Panel
- Full Super Admin surface at `/admin/*` with Events, Attendees, and Matches list views (cross-tenant)
- Super Admins can create matches across any event via a dedicated modal
- Auth gate enforced server-side via `users_profiles.user_role === 'super_admin'`; no service-role key ever leaves the server
- Reuses `createAdminClient()` (was previously dead code) to bypass RLS for cross-tenant queries

---

### Resolved Limitations from v1.0.0

- ~~**No transactional email UI:**~~ Resolved. Email status badges and resend buttons are now visible per match in the admin panel; six lifecycle templates fire automatically through the orchestrator
- ~~**No AI auto-matching:**~~ Partially resolved. Organizers can now click **Get AI Suggestions**, accept or deny each suggestion individually; the AI proposes pairings ranked by confidence
- The remaining v1.0.0 limitations (no self-service coupon management, manual tenant onboarding, no test suite) still apply

---

### Migrations

This release ships two SQL migrations that must be applied:

1. `20260407000024_add_unlocked_match_state.sql` — adds `unlocked` to the `matches.status` CHECK constraint and backfills any existing `accepted` rows that already had `unlocked_at` set
2. `20260408000025_audit_log_attendee_support.sql` — makes `activity_log.user_id` and `event_id` nullable, weakens the FK cascades to `SET NULL`, adds an `attendee_id` column with FK to `event_attendees`, mirrors the same changes on `email_log`, and updates RLS policies. Adds CHECK constraints requiring at least one actor (`user_id` OR `attendee_id`) on both tables.

Both migrations are idempotent and safe to run on existing data.

---

### New Environment Variables

| Variable | Required | Description |
|---|---|---|
| `MATCH_REMINDER_DAYS` | optional, default `3` | Days a match can sit in `notified` before the reminder cron sends a one-time follow-up email |
| `CRON_SECRET` | required in production for `/api/cron/match-reminders` | Bearer token authenticating the reminder cron job |

The Stripe and Supabase env vars are unchanged.

---

### Technical Notes

- **`useWatch` performance pattern:** the Create Event modal moved from `watch()` (which re-renders the entire form on every keystroke) to isolated `useWatch` subscriber subcomponents, leaving form inputs stable while the live preview updates
- **TanStack polling everywhere:** stats and activity widgets use `refetchInterval: 10_000` plus `refetchOnWindowFocus` — the codebase intentionally avoids Supabase Realtime channels to keep infrastructure simple
- **Email orchestrator dedup primitive:** `hasSuccessfulSend(matchId, emailType)` short-circuits any duplicate send within a (match, type) pair; failures don't count, so retries always work
- **Per-attendee action attribution:** because `activity_log.user_id` and `attendee_id` are now both nullable with a CHECK constraint requiring at least one, the audit feed can correctly attribute attendee actions to the actual attendee identity instead of fudging them as the organizer

---

## Version 1.0.0 — April 2, 2026

### Overview

Dream is a networking event platform that enables organizers to create branded events, invite attendees, and facilitate meaningful professional connections. Attendees complete a guided onboarding where they submit what they're seeking (Dreams) and what they offer (Gives). Organizers then manually pair attendees into Matches using AI-generated context and curation tools. This release represents the full v1 product: event lifecycle management, AI-assisted onboarding, match curation, Stripe-gated activation, and an admin oversight dashboard.

---

### New Features

#### Event Management
- Create, edit, and delete events with custom branding (name, description, cover image, accent color, host name)
- Set event date, location, and attendee cap with automatic enforcement at registration
- Event status lifecycle: Draft → Active → Archived
- Event activation gated behind a one-time Stripe payment ($49 platform fee)
- Coupon code support for discounted or complimentary event activation

#### Attendee Onboarding
- Invitation-based onboarding via unique token links (12-hour expiry)
- Multi-step flow: profile setup → dream submission → give submission → review
- Organizers can add attendees individually or in bulk via CSV/list import
- Resend invitation tokens from the attendee management panel
- Onboarding completion tracked per attendee with timestamp

#### AI-Powered Suggestions
- Dream suggestions generated by GPT-4o-mini based on the attendee's occupation (3 tailored suggestions per request)
- Give suggestions generated the same way, using first-person framing
- Automatic tag suggestions for both Dreams and Gives
- Inspiration Dreams panel: anonymized dreams from other attendees surfaced during onboarding to help with ideation

#### Matching
- Organizer-curated matching: pair any Give with any Dream across attendees
- Match direction tracked (who is giving, who is receiving)
- Match status progression: Pending → Notified → Accepted / Declined
- Soft-delete for matches (status set to `deleted`, data preserved)
- Draft text field on matches for organizer notes and context
- AI-assisted draft generation: produce contextual match descriptions from give/dream content
- Per-attendee match view for granular management

#### Payments
- Stripe PaymentIntent flow for event activation
- Webhook-driven activation: event status updated automatically on `payment_intent.succeeded`
- Payment state persisted per event (`payment_completed`, `stripe_payment_intent_id`)

#### Admin Dashboard
- Platform-wide stats: total users, active events, total matches, total attendees
- Recent users and events lists
- Activity feed tracking key actions: event created, attendees invited, onboarding completed, matches accepted/declined
- Role-based access: admin dashboard restricted to `super_admin` role

#### Authentication & Access Control
- Email/password and magic link authentication via Supabase Auth
- SSR cookie-based sessions (no client-side token exposure)
- Protected route middleware for dashboard and profile pages
- Token-gated attendee routes (no account required for onboarding)
- Four user roles: `user`, `organizer`, `event_admin`, `super_admin`
- Row-level security on all database tables with tenant isolation

---

### Technical Highlights

- **Service layer:** All database operations go through typed service functions returning `ServiceResult<T>`, keeping API routes thin and testable
- **Three-layer type system:** Raw DB types (snake_case) → domain entity types (camelCase) → API response types, with explicit mapper functions at each boundary
- **Tenant isolation:** Every table carries a `tenant_id` with RLS policies enforcing data separation at the database level
- **Atomic design components:** UI is organized into atoms, molecules, organisms, and templates — no monolithic page components
- **Centralized environment validation:** All required env vars validated at startup via Zod; missing vars produce a clear error at boot, not at runtime
- **Biome v2:** Single tool for linting and formatting (replaces ESLint + Prettier)

---

### Known Limitations

- **No transactional email UI:** Invitation emails and match notifications are backend-driven; there is no template editor or delivery log visible to organizers
- **No self-service coupon management:** Coupons must be created directly in the database; there is no organizer-facing coupon UI
- **No AI auto-matching:** AI is used for suggestions only; all final matches are created manually by the organizer
- **Single tenant per deployment:** Multi-tenancy infrastructure is in place but onboarding for new tenants is manual
- **No test suite:** Automated tests are not yet configured; Biome handles static analysis only
