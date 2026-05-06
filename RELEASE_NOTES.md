# Release Notes — Dream

## Version 1.5.0 — April 29, 2026

### Overview

Milestone 4 is a focused round of polish on top of the v1.4.0 surface. Organizers get a faster nav, a leaner Create Event flow, and a real "click the row" detail experience on Past Matches. Attendees get a redesigned match card that leads with the actual exchange (Give → Dream) instead of the other person's avatar, can finally remove individual Dreams or Gives from their profile, and now have to provide a phone number — which gets locked alongside their email after submission. Super admins inherit the new match-detail modal for free and get a proper expandable profile view on the Attendees page (the spreadsheet sprawl is gone).

---

### New Features

#### Sidebar Restructure (Organizer)
- The **Overview** link is now top-level, sitting directly under the Dream logo.
- The active-event selector (gray button + the `+` to create a new event) moved into the **Event** section underneath the subtitle, where the event-scoped nav (Details, Attendees, Dreams, Gives, Matches, Activity) lives. The previous spot above the nav is gone.
- Net effect is a tighter visual hierarchy: top-level destinations sit with the brand, event-scoped tools cluster with the event picker.

#### Create Event — One Timing Question, Not Two
- Removed the **"When do you want matches to be made?"** radio (Before / During / After / Anytime). It was data-collection only and added friction without driving any behavior.
- The remaining timing question — **"When should matches be delivered?"** — is unchanged and still drives the post-event-matches cron gate. Existing events keep their stored `match_timing_preference` value; the column simply isn't surfaced in the form anymore.

#### Phone Required & Locked Like Email
- Phone is now a **required** field in onboarding (Step 1) and in the returning-user review screen — same weight as email.
- Once submitted, **phone becomes non-editable** in every profile-edit surface, mirroring how email already behaves. The Edit Profile modal renders the phone as a read-only display ("Locked once set, just like your email."). The returning-user review locks the input when a prior phone is on file and only allows entry when none was previously set (legacy attendees).
- Validation on the wire stays at app-level (Zod min/max). The DB column remains nullable so legacy rows aren't broken; they'll be prompted on next profile edit / next event join.

#### Attendee Match Card — Lead With the Exchange
- The unlocked match card was reordered so **the actual Give and Dream content sits at the top of the card**, regardless of role. Each is labeled with viewer-aware copy: a giver sees *"You're giving"* / *"Their dream"*; a receiver sees *"They're giving"* / *"Your dream"*.
- The matched person's avatar, name, occupation, email, and phone now sit **below** the exchange — not above it.
- The orange CTA reads **Generate Email**. The previously always-on "Suggested Intro" widget (with its eager `/ai-draft` fetch) was removed entirely — until the CTA is tapped, no panel exists. Tapping flips the CTA into the existing collapsible `GeneratedEmailPanel`, which keeps its session-aware default-collapsed-on-reload behavior from spec I6.
- Copy Email, Copy Phone, and *I connected with them* stay in the bottom action grid as before.
- Net effect: less screen real estate burned on the avatar, faster path to "what is this match actually about", no AI fetch on mount.

#### Delete Dreams or Gives From Your Profile
- Each item in the attendee dashboard's **My Dreams & Gives** widget now has a trash icon. Two-tap confirm pattern ("Tap delete again to confirm" with a 4-second auto-dismiss) — no destructive surprise on a misclick.
- New token-authed endpoints `DELETE /api/event/[eventId]/dreams/[dreamId]?token=...` and `DELETE /api/event/[eventId]/gives/[giveId]?token=...`. Both verify ownership by attendee token before deleting.
- **Cascade behavior is layered:**
  1. The DB FK `matches.dream_id` / `matches.give_id` is `ON DELETE SET NULL` (already in place since v1.0). So any match that referenced the deleted item loses its link automatically.
  2. The endpoint pre-fetches affected match ids before the delete, then flips each one to **`status='deleted'`** so the organizer's Past Matches view treats them as stale rather than zombie pending rows.
  3. The match-resend route refuses with HTTP 400 on `status='deleted'` ("This match was removed because the attendee deleted the underlying Dream or Give. Re-notify is disabled.").
  4. An `activity_log` row is written (`attendee.dream_deleted` / `attendee.give_deleted`) with the affected match IDs in metadata — visible in the User Activity Feed as *"{name} removed one of their Dreams"* / *"…their Gives"*.
- The widget calls `router.refresh()` after a successful delete so any soft-flagged matches disappear from the attendee's matches list immediately.

#### Past Matches — Click a Row, See Everything
- Past Matches table rows on **both the organizer's match panel and the super admin's overlay** are now clickable (and keyboard-activatable via Enter / Space).
- Clicking opens a new **Match Detail modal** that shows: status pill, created date, the **Give** and **Dream** content side-by-side (with category badges and explicit "removed by attendee" copy when the underlying submission was deleted), both sides' profiles (avatar, name, occupation, email, phone — clickable `mailto:` / `tel:` links), and a lifecycle timeline (notified at, responded at, unlocked at).
- Two actions live in the modal footer: **Re-notify** (only shown when status is `pending` or `notified`) and **Delete match** (with the same two-tap confirm pattern as Dream/Give deletion). The pre-existing inline Re-notify button on the table row stays — clicking it stops event propagation so it doesn't also open the modal.
- One round-trip per modal open: new endpoint `GET /api/events/[id]/admin/matches/[matchId]/detail` joins matches, both attendees, both profiles, and the dream/give in a single response. Authorizes both organizer (event owner) and `super_admin`.
- Because `MatchPanelView` is the shared organism between the per-event organizer page and the super admin overlay at `/admin/matches`, the modal lights up on both surfaces with no extra wiring.

#### Super Admin Attendees — Expandable Profile View
- The Dreams and Gives spreadsheet columns are gone from `/admin/attendees`. They were dense, lossy, and made the row width spill horizontally.
- Replaced with a **clickable row → full profile modal** showing: large photo, name, occupation, joined-date / event context, all contact methods (mailto, tel, personal link) on one row, the one-liner as a quoted block when present, the existing spreadsheet meta (Date Joined, Last Activity), and **Dreams / Gives rendered as proper profile sections** — full description, category badge, tags — not raw row data.
- Phone is now a first-class column in the table itself.
- The endpoint at `/api/admin/attendees` was extended to return phone, photo URL, personal link, one-liner, and dream/give category + tags so the modal renders without a second fetch.

---

### Activity Log — New Action Constants

Two new entries added to `ACTIVITY_ACTIONS`:

| Constant | Value | Where it surfaces |
|---|---|---|
| `ATTENDEE_DREAM_DELETED` | `attendee.dream_deleted` | User Activity Feed: *"{name} removed one of their Dreams"* |
| `ATTENDEE_GIVE_DELETED` | `attendee.give_deleted` | User Activity Feed: *"{name} removed one of their Gives"* |

Both carry `metadata.affectedMatchIds` so the audit trail records exactly which matches were soft-deleted by the cascade.

---

### Migrations

**None.** Every change in this release rides on existing schema. The Dream/Give cascade uses the v1.0-era `ON DELETE SET NULL` FKs plus the v1.1-era `status='deleted'` enum value. The new Match Detail and Attendee Detail surfaces only read existing columns. `match_timing_preference` is left in place for backwards compatibility with stored values from v1.3 events.

---

### New Environment Variables

None.

---

### Technical Notes

- **`MatchPanelView` shared organism still pays off.** The detail modal was added to one component and surfaces in two products (organizer + super admin overlay) with zero duplicated wiring. The detail endpoint's auth gate accepts either `event.organizerId === user.id` or `users_profiles.user_role === 'super_admin'`.
- **Soft-flag instead of hard-delete on cascade.** When an attendee deletes a Dream or Give, the SQL FK SET NULL fires automatically, but we then explicitly UPDATE affected matches to `status='deleted'`. This keeps the row + audit trail intact, lets the resend route refuse cleanly on a single status check, and means the organizer sees "Removed" in the Past Matches modal rather than a phantom pending row with empty give/dream blocks.
- **Two-tap delete confirmation pattern** (My Dreams & Gives + Match Detail's Delete button) replaces a separate confirmation modal. The button itself flips into "Tap again to confirm" for 4 seconds, then resets. Cheaper UX than a full modal, still defends against single-click accidents.
- **Match card no longer makes an `/ai-draft` request on mount.** With the Suggested Intro panel removed from the upfront layout, the card has zero AI calls until the user explicitly taps Generate Email. Faster card render, fewer OpenAI calls per session, identical post-tap UX.
- **Phone required at app layer, not DB layer.** A NOT NULL constraint on `attendee_profiles.phone` would break existing rows. The validation is enforced in onboarding + returning-user review going forward; legacy rows with NULL phone get prompted to fill it in the next time they join an event (the returning-user review allows entry only when the prior phone is null).
- **Detail-modal endpoint uses a single `Promise.all` fan-out** for attendee rows, profile rows, dream, and give — one request per modal open instead of N. Both dream and give are fetched conditionally so a soft-flagged match (where one side is null) doesn't issue a wasted query.

---

## Version 1.4.0 — April 25, 2026

### Overview

This release closes the remaining Milestone 3 gaps and layers a full white-label branding system on top of every attendee-facing surface. Organizers can now upload their own logo and pick an accent color that propagates through headers, buttons, badges, confetti, and gradients — the attendee experience visibly belongs to the event host, not to Dream. Match cards gain phone-number support (capture through onboarding, Copy Phone, click-to-call) plus a new "I connected with them" confirmation that feeds the organizer's User Activity Feed. And a new post-event summary email wraps every event with an automatic recap to the organizer once the event date has passed.

---

### New Features

#### White-Label Event Branding (Section J)
- Each event now carries a **custom logo URL** and a **custom accent color**. Both are optional; both are set in Create Event and editable in Edit Event.
- New `WhitelabelHeader` atom renders the organizer's logo (or the Dream wordmark as fallback) on every attendee-facing page: the onboarding landing page, the dashboard, and the invalid-link / blocked-event states.
- New `WhitelabelScope` atom wraps attendee surfaces and overrides the `--primary` and `--ring` CSS custom properties with the event's accent color. Every primary button, focus ring, badge, link, and blurred decorative circle picks up the override automatically — no component changes needed.
- **Organizer-facing surfaces always show Dream branding** regardless of `logoUrl`/`accentColor`. The dashboard, admin, and super-admin routes are intentionally outside the scope.
- Hardcoded orange gradients across six onboarding files (`step-profile`, `step-review`, `step-dreams`, `step-gives`, `step-complete`, `returning-user-review`) were removed so white-labeled events no longer flash Dream orange in a headline mid-wizard.
- The success-screen confetti reads `--primary` from the live DOM at firing time via `getComputedStyle()`. White-labeled events fire confetti in the organizer's brand color; Dream-branded events fall back to the standard orange.
- Logo upload accepts PNG/JPG/SVG; the existing Supabase Storage pipeline handles it. Removing the logo clears the field and falls back to the Dream wordmark.

#### Phone Number Support on Attendee Profiles
- New `phone` column on `attendee_profiles`. Captured during onboarding in the Profile step as an optional field, editable from the Edit Profile modal, and surfaced in the Returning User review screen alongside the other profile fields.
- Every profile snapshot endpoint (`/api/onboarding/[eventId]/prior-profile`, `/api/event/[eventId]/attendee-profile`) now returns phone, so returning attendees carry their number across events.
- **Unlocked match cards display phone as a clickable `tel:` link** next to the email address. Two new buttons in the card's K1 bottom action grid: **Copy Phone** (mirrors the existing Copy Email behavior — 2-second success flash, fires the `ATTENDEE_CONTACT_COPIED` activity log) and a responsive `sm:col-span-2` layout so Copy Phone renders only when the match actually has a number.
- Attendee profile card on the event dashboard renders the phone in the same style as the personal link — small icon, tel-protocol anchor.

#### "I Connected With Them" — Activity Feed Gap Closed (Section K1 + B)
- New **"I connected with them"** action button in the unlocked match card's bottom action row. Taps silently log `ATTENDEE_CONNECTED` through the existing attendee-activity endpoint and flip the button to a disabled green "Connected ✓" pill for the rest of the session.
- Server-side dedup scopes the action per `(attendee, matchId)` — repeat taps across sessions no-op silently, so the organizer's User Activity Feed never double-counts the same connection.
- The route's dedup branch was refactored: `PER_MATCH_DEDUPED_ACTIONS` is now its own set (alongside the existing `DEDUPED_ACTIONS`), so `ATTENDEE_MATCH_OPENED` and `ATTENDEE_CONNECTED` share the "dedup by matchId from metadata" treatment cleanly instead of through an inline conditional.
- New feed phrasing: **"{attendee name} connected with their match"**, added to `ATTENDEE_ACTIONS` on the User Activity Feed alongside the existing onboarding / invite / match lifecycle phrases.
- Intentionally ephemeral UI: on page reload, the button resets to untapped. The spec treats this as an observational confirmation rather than persistent state; the server dedup is sufficient for the organizer's feed.

#### Post-Event Summary Email (Section L / M3)
- New cron route **`POST /api/cron/post-event-summaries`** sends every organizer a one-shot recap once their event's `event_date` has passed. Recap contents mirror the four **Event Recap** metrics on the organizer dashboard: Dreams Submitted, Gives Offered, Connections Made, Contacts Unlocked.
- Dedup primitive: a successful send writes `email_log` with `email_type='post_event_summary'` and `event_id` set. Every subsequent cron run skips any event that already has a `sent` row. **Idempotent by design** — the cron can safely run hourly.
- Authenticated with the existing `CRON_SECRET` Bearer header. Refuses to run in production if `CRON_SECRET` is unset (same pattern as `/api/cron/match-reminders` and `/api/cron/post-event-matches`).
- New `EmailType` constant `post_event_summary` and a dedicated `lib/email/send-event-summary.ts` helper that assembles the metrics, renders the HTML, and logs success/failure through the standard pipeline.

#### Email Generation Polish
- The Generate-Email route (`/api/event/[eventId]/matches/[matchId]/generate-email`) got a prompt tune-up for subject-line concision and friendlier fallback error copy when Dream/Give text is missing or too short.
- The inline `GeneratedEmailPanel` surfaces the updated error copy without breaking session-aware collapse behavior.

---

### Migrations

Three additive SQL migrations, safe to apply on a live table without downtime:

| Order | Migration | Purpose |
|---|---|---|
| 1 | `20260424000032_add_logo_url_to_events.sql` | Custom logo URL + accent color on `events` for white-label branding |
| 2 | `20260424000033_add_phone_to_attendee_profiles.sql` | Optional phone number on `attendee_profiles` |
| 3 | `20260424000034_add_event_id_to_email_log.sql` | `event_id` on `email_log` — powers per-event dedup for post-event summaries |

Apply in order. Each uses `ADD COLUMN IF NOT EXISTS` with safe defaults; the application layer coalesces missing columns to `null` during the rollout window.

---

### New Environment Variables

None. `CRON_SECRET` (already required in production since v1.1.0) now additionally gates the new post-event summaries cron, but no new variable is introduced.

---

### Schedule the New Cron

Point your scheduler at:

```
POST /api/cron/post-event-summaries
Authorization: Bearer $CRON_SECRET
```

Hourly is a reasonable cadence. Only events whose `event_date` is in the past and which do not yet have a `post_event_summary` `sent` row in `email_log` are touched. Running more often is safe — it just burns a few extra queries.

Three crons are now active:
- `POST /api/cron/match-reminders` — reminder emails for matches idle in `notified`
- `POST /api/cron/post-event-matches` — flush deferred notifications for events with `after` delivery timing
- `POST /api/cron/post-event-summaries` — one-shot recap email per event

All three share the same `Authorization: Bearer $CRON_SECRET` scheme.

---

### Technical Notes

- **CSS-var-driven white-labeling:** `WhitelabelScope` sets `--primary` and `--ring` on its root element via an inline style. Every child component that references `bg-primary`, `text-primary`, `border-primary`, `ring-primary`, etc. picks up the override through Tailwind's CSS-variable-backed tokens. Confetti reads the same variable at firing time via `getComputedStyle()`, so brand color propagates even through imperative calls that can't consume the React tree.
- **Phone is optional everywhere:** onboarding validates format only when a value is present, the match card's Copy Phone button renders conditionally, and the returning-user prior-profile snapshot tolerates attendees who didn't supply a number on their last event.
- **`ATTENDEE_CONNECTED` is observation-only:** the button does not mutate match state and does not block anything. A future ticket could add persistent UI ("you already told us you connected") by adding a GET probe on the endpoint, but the spec intentionally calls for a lightweight confirmation rather than a round-trippable match-accept analog.
- **Event recap metrics are computed server-side:** `send-event-summary.ts` runs the same four count queries the dashboard already uses (dreams, gives, accepted-or-unlocked matches, `attendee.contact_copied` rows), so the email and the dashboard never disagree on the numbers.
- **Dedup via `email_log.event_id`:** the new column is nullable (existing match-lifecycle rows don't have one). The post-event-summaries cron's `sent + event_id + email_type` filter is indexed through the existing `email_log` indexes; no new index was required.

---

## Version 1.3.0 — April 23, 2026

### Overview

This release is the second round of client revisions. The theme is "make every surface feel like a product, not a dashboard": the organizer's match panel is now a proper two-tab workspace, the super admin can drop into any event's match panel from a single grid view, the attendee's match card leads with a human-written sentence explaining why the match exists, and a new Generate Email feature collapses the five-step copy-paste ritual into one tap. Underneath, match delivery timing is now configurable per event, AI language has been scrubbed from every user-visible string, and every freeform Dream/Give submission passes through a silent auto-correct before it commits.

---

### New Features

#### Organizer Match Panel — Two-Tab Redesign
- **Tab 1: Generate Matches** — default landing tab. Renders a clean centered orange **Find Matches** CTA with no suggestion cards. Tapping runs the AI matcher; the view populates with cards showing the giver's name, the receiver's name, the full untruncated Give, the full untruncated Dream, and a likelihood percentage (0–100). Each card has **Accept** and **Deny** actions. A search bar only appears after generation runs.
- **Tab 2: Past Matches** — spreadsheet table with columns for **Match Date**, **Status** (Pending / Completed / Declined), **Giver**, **Receiver**, and a per-row **Re-notify** button on pending rows. Search bar is always visible.
- Accept now **auto-sends the match-notification email** (honoring the event's delivery-timing setting — see below) and transitions the match to `notified`. Failures get logged through the existing orchestrator so organizers can resend from Past Matches without blocking the approval.
- Deny permanently blacklists a pair — the pair will never resurface in future AI suggestions. Dedup is bidirectional against every non-deleted match, every previously-approved suggestion, and every previously-rejected suggestion.
- The top-right orange CTA is now **Manual Match only**. The AI-suggestion modal is gone; everything lives inline in Tab 1.
- Match-suggestion rows now persist the AI confidence score plus the exact Give/Dream text the model considered, so percentages and untruncated text survive page refreshes.
- Super admins viewing a per-event match panel see the same redesign via the organizer route.

#### Super Admin — Search, Filters, and Event-Cards Matches
- **Events page**: real-time search over event name, organizer name, and organizer email. Status filter dropdown with live counts. Sortable columns (Event, Attendees, Date Created, Last Activity). New columns **Date Created** and **Last Activity** (latest `activity_log` row for the event, falling back to event creation time).
- **Attendees page**: search by name or email. Event filter dropdown (auto-populated from events with attendees). Sortable columns. New columns **Date Joined** and **Last Activity**.
- **Matches page — complete redesign.** The flat cross-tenant table is gone. Default view is a grid of event cards showing event name, organizer, attendee count, Date Created, and Last Activity. A search bar filters cards in real time. No orange CTA on the default grid per spec.
- Tapping an event card opens a **large overlay** (`max-w-5xl`) containing the **full organizer Match Panel** — both tabs, AI generation, Accept/Deny, Past Matches table, re-notify, and the manual-match CTA. Super admins now work on behalf of any organizer without leaving the Matches surface.
- The match-panel content is extracted into a new reusable `MatchPanelView` organism so the organizer page and the super admin overlay share exactly one implementation. React Query cache is shared between both surfaces.

#### Activity Page — Repurposed as User Activity Feed
- The per-event Activity page is no longer a mixed organizer/attendee timeline. It's now a read-only surveillance feed showing only what **attendees** are doing.
- Renders each entry as a plain-language sentence with a relative-time subtitle below. Examples: "Jane Smith completed onboarding", "Jane Smith clicked their invite link", "Jane Smith copied a match's contact email".
- Three new `ACTIVITY_ACTIONS` are captured:
  - `ATTENDEE_INVITE_CLICKED` — fired on the onboarding landing page via a token-authed log endpoint (deduped to once per attendee lifetime)
  - `ATTENDEE_MATCH_OPENED` — fired on match-card mount, deduped per (attendee, match)
  - `ATTENDEE_CONTACT_COPIED` — fired inside `copyEmail()` on the unlocked match card
- A new `POST /api/event/[eventId]/attendee-activity` endpoint token-authenticates the attendee and server-side-dedupes these events. Action allowlist rejects any attempt to spoof arbitrary log strings from the client.
- The feed heading is now "User Activity Feed" (previously "Activity Feed"). Filter dropdown removed — the feed is curated by action type on the server side.
- Organizer-side match lifecycle events (MATCH_CREATED, MATCH_NOTIFIED, SUGGESTION_REJECTED, etc.) are still logged but are intentionally hidden from this page — match activity lives in the Past Matches tab (spec A1/B1).

#### Organizer Event Overview & Dashboard
- **Event type pill restyled.** No more backend-looking `FOUNDER_DINNER` text. A new `EventCategoryBadge` atom converts stored values to readable labels ("Founder Dinner", "Hacker House", "Accelerator Demo Day") and applies a distinct soft-pastel accent per category (purple, indigo, pink, emerald, etc.). Values not in the curated map get a deterministic hash-based fallback palette so nothing ever regresses to gray.
- **Share button** on every event widget on the organizer overview grid, and a prominent orange **Share Invite Link** CTA in the top-right of the per-event dashboard header. Copies a public invite URL to clipboard with a toast confirmation.
- **Public self-join flow.** The shared link goes to a new `/event/[id]/join` landing page where the visitor enters their name and email, gets an `event_attendees` row created (with token rotation for returning emails), and is redirected straight into the existing onboarding flow. Only active events accept self-joins; attendee caps are enforced server-side. Self-joins surface in the User Activity Feed.
- **Paid / Unpaid tag removed** from the per-event dashboard — both the header pill and the sidebar row. The organizer already knows their payment status; the visual indicator was noise.
- **Event Recap block** added to the per-event dashboard stats. Four always-on success metrics: **Dreams Submitted**, **Gives Offered**, **Connections Made** (accepted-or-unlocked matches), **Contacts Unlocked** (count of `attendee.contact_copied` rows in `activity_log`). The existing Operational metrics (Invites Sent, Matches Created, Contact Reveals, Acceptances) remain below.

#### Create Event Form — New Questions & Preview Fixes
- New question **"When should matches be delivered?"** with two options: Before / During (immediate send) or After the event (hold until `event_date` passes). **Drives actual send behavior** — see the cron item below. Defaults to Before / During. Editable later from the Edit Event modal.
- New question **"When do you want matches to be made?"** with four options: Before / During / After / Anytime. **Data collection only** per spec — stored for internal analytics on `events.match_timing_preference` and never surfaced anywhere attendee-facing, in matching logic, or in email triggers. Distinct from the delivery-timing setting above.
- **Live Preview panel text fixes**: the green status pill now reads **Attendee View** (was "Live Preview"). The duplicate grey "attendee view" label with the Eye icon in the top-right of the preview has been removed entirely.

#### Attendee Profile — New Field + Searchable Occupation
- **One-liner field** — a short personal statement (≤160 chars, enforced client and server). Displayed on the attendee's event-page profile widget as an italic quote with a small quote icon, directly below the existing profile info. Editable via the Edit Profile modal, collected in onboarding step 1, and reflected in the returning-user review screen. Optional.
- **Occupation is now a searchable dropdown.** New `SearchableSelect` atom supports click-to-open, live filter, ↑/↓/Enter/Esc keyboard navigation, and click-outside-to-close. `FormFieldSearchableSelect` wrapper slots into existing `react-hook-form` flows via `Controller`.
- `OCCUPATION_OPTIONS` replaced with the client-supplied 12-item list: Founder / Co-founder, Startup Operator (COO, Chief of Staff), Product & Design, Engineer / Developer, Investor (Angel / VC), Advisor / Mentor, Sales & Growth / GTM, Marketing & Brand, Student, Event Organizer, Content Creator / Social Media, Other.
- Legacy occupation values still stored on existing attendee rows (`founder`, `engineer`, etc.) render readably via the profile card's label lookup — they just aren't offered in the new dropdown. Existing attendees are prompted to the new list only when they next edit their profile.

#### Attendee Match Cards — New Header, Match Reason, Generate Email
- **Header redesigned** (unlocked state). Small circular avatar (`w-10 h-10 rounded-full`) left-aligned, full name on the same line. Occupation and email moved into a block below. Header feels lighter and more personal.
- **Match reason sentence** — every match card (both `notified` and `unlocked` states) renders a single AI-generated, human-tone sentence explaining why the match exists, with viewer-specific framing:
  - Attendee is the giver → *"You can help them land their first 10 enterprise customers."*
  - Attendee is the receiver → *"They can help you hire early — eight years running talent at two YC startups."*
  - Reads like editorial copy. The system prompt explicitly bans *match / pairing / synergy / complementary / optimal / fit / algorithm* and templated openers (*Because…*, *This match…*, *They both…*).
  - Cached to `matches.why_sentence` on first fetch; every subsequent view is a single DB read.
- **Generate Email feature.** A new primary CTA at the bottom of every unlocked match card.
  - One tap → the system server-side-determines giver vs receiver from `match.direction`, runs the correct AI cleaning call (Template A cleans the receiver's Dream; Template B cleans the giver's Give), assembles the full template, persists subject + body to `matches.generated_email_subject` / `_body`, and renders the result inline at the bottom of the same card. No new page, no modal.
  - The cleaning prompts are the client-supplied copy **verbatim** (I4). Max 60 tokens per call, enforced. Parallelizable when future templates add more dynamic fields.
  - Expanded state has an **editable Subject** and **editable Body** with an independent one-tap **Copy** button next to each label. Clicking an unfocused field also triggers copy; once focused, further clicks stay in edit mode so typing works naturally.
  - **Never regenerates.** Once persisted, the same subject + body is returned on every subsequent fetch — per spec, the first write wins.
  - **Session-aware collapse.** Emails generated in the current session stay expanded until the user manually collapses. On the next page load, the default is always collapsed — the widget renders as *"Email ready. Tap to expand."* (exact spec wording).
  - **Graceful degradation.** If the AI cleaning call fails, the raw submission text falls into the template so the user never sees an unfilled `[bracket]`. If Dream/Give text is missing entirely, the CTA surfaces the exact spec copy: *"Unfortunately this email cannot be generated right now."*

#### AI Rephrase with Confirm Step
- When an attendee adds a Dream or Give during onboarding, the text is posted to a new `/api/event/[eventId]/rephrase` endpoint (token-authed) before the entry commits to local state.
- If the polished version differs meaningfully from the original, a small modal opens titled *"Does this sound right?"* with three buttons: **Edit mine** (returns to the textarea preloaded with the original), **Keep mine** (commits the original), **Use this** (commits the polished version). If the LLM returns no change, the modal silently self-commits — auto-correct is invisible when there's nothing to correct.
- No AI-voice language anywhere. The modal copy frames it as tidying up a submission, never as an AI suggestion. Fallback on LLM failure returns the original text so submission is never blocked.

#### Match Delivery Timing + Post-Event Cron
- Each event now carries a `match_delivery_timing` setting (`before_during` or `after`). Organizers pick in Create Event and can change in Edit Event. Defaults to `before_during` (the previous immediate-send behavior).
- On AI-suggestion accept, the auto-notify step is **gated** on this setting. With `before_during` the email sends immediately; with `after` the match stays `pending` and no email goes out until the cron flushes it.
- New cron route `POST /api/cron/post-event-matches` (auth-gated by `CRON_SECRET`) scans events with `after` timing whose `event_date` has passed, flushes pending matches through the existing `orchestrateMatchEmail` + state-machine pipeline, transitions them to `notified`, and writes `MATCH_NOTIFIED` activity rows. Idempotent — the orchestrator dedupes on `(matchId, 'match_notification')`.
- Attendee-facing UX is identical in both modes — the match card profile shows the same information regardless of timing.

#### Outcome-First Copy, Round 2
- The AI matchmaker reasoning prompt was rewritten with an explicit vocabulary blocklist (*algorithm, semantic, match, matching, pairing, suggest, recommend, likely, optimal, complementary, synergy, fit*) and templated openers blocklist (*Because, This match, They both, Since*). Good-vs-bad few-shot example included so the model writes "Priya mentors first-time founders on fundraising, which is exactly where Alex is stuck right now" instead of "This is a strong complementary match between a Giver and Receiver."
- Same discipline applied to the match-reason sentence prompt (H2) and the Generate-Email cleaning prompts (I4).

---

### Migrations

This release ships six SQL migrations. All are additive and use `ADD COLUMN IF NOT EXISTS` with safe defaults — every migration is safe to apply on a live table without downtime.

| Order | Migration | Purpose |
|---|---|---|
| 1 | `20260422000026_add_confidence_and_text_to_match_suggestions.sql` | AI confidence percentage + stored give/dream text on `match_suggestions` |
| 2 | `20260423000027_add_one_liner_to_attendee_profiles.sql` | Attendee one-liner field |
| 3 | `20260423000028_add_match_delivery_timing_to_events.sql` | `before_during` / `after` send-gate column on `events` (defaults to `before_during`) |
| 4 | `20260423000029_add_match_timing_preference_to_events.sql` | Analytics-only create-event survey question (nullable) |
| 5 | `20260423000030_add_why_sentence_to_matches.sql` | Cached match-card reason sentence |
| 6 | `20260423000031_add_generated_email_to_matches.sql` | Persisted Generate-Email subject + body |

Apply in the order above. The application layer handles missing columns gracefully during the rollout window — all new reads coalesce to sensible defaults — but every feature requires its migration applied before it writes.

---

### New Environment Variables

| Variable | Required | Description |
|---|---|---|
| `CRON_SECRET` | required in production for both cron routes | Previously required for `/api/cron/match-reminders`; now also gates `/api/cron/post-event-matches`. Both routes refuse to run in production without it. |

`OPENAI_API_KEY` remains required — it now powers match suggestions, match-reason sentences, Dream/Give rephrasing, and the Generate-Email cleaning calls.

No other new environment variables.

---

### Schedule the New Cron

Point your scheduler at:

```
POST /api/cron/post-event-matches
Authorization: Bearer $CRON_SECRET
```

Hourly is a reasonable cadence. Only events with `match_delivery_timing = 'after'` whose `event_date` is in the past are touched, and the send orchestrator dedupes on `(matchId, 'match_notification')` — running more often is safe, just wasteful. The existing `/api/cron/match-reminders` schedule is unchanged.

---

### Technical Notes

- **Shared `MatchPanelView` organism:** the match panel tab logic, AI suggestion flow, past-matches table, and manual-match modal were extracted into one reusable component keyed on `eventId`. The organizer page wraps it with a back link + title header; the super admin page wraps it in a `max-w-5xl` modal. React Query cache keys are shared, so data fetched on one surface is instant on the other.
- **Attendee-authed activity endpoint:** the User Activity Feed's three new events (`invite_clicked`, `match_opened`, `contact_copied`) are logged from the client via a token-authenticated POST. An allowlist prevents clients from writing arbitrary action names, and server-side dedup (once per attendee for invite_clicked, once per `(attendee, matchId)` for match_opened, every time for contact_copied) means the client can fire liberally on mount without polluting the log.
- **Cleaning prompt discipline:** the Generate-Email cleaning prompts are copy-pasted verbatim from the client spec with a comment warning not to rewrite them. The route runs `max_tokens: 60` per spec and strips stray wrapping quotes/trailing punctuation the model adds despite the rules.
- **Session-aware email collapse:** the Generate-Email panel tracks `existedOnMountRef` so emails generated in the current session stay expanded until manually collapsed, while emails that already existed on mount default to collapsed. Manual collapse during a fresh session persists for the rest of that session — on the next page load the state resets to collapsed.
- **AI failure fallback for email templates:** the cleaning call returns `null` on any exception; the route substitutes the raw submission text into the template so unfilled `[bracket]` placeholders never reach the UI. If required fields (name, event name, dream/give text) are missing entirely, the route returns 422 with the exact spec copy rather than a partial template.
- **Event-cards grid uses the existing `/api/admin/events` endpoint** — extended in this release to include `lastActivity` computed from a batched `activity_log` query. No new endpoint required for the Matches grid.
- **Match delivery timing is defensive:** the accept route reads `event.matchDeliveryTiming` directly from the hydrated event record and only calls the email orchestrator when the value is `before_during`. The cron is the single source of truth for `after` sends; idempotency means a misconfigured run won't double-fire.

---

## Version 1.2.0 — April 15, 2026

### Overview

This release is a product-feel pass. The theme is outcome-first: three shifts that together move Dream from "a matching tool that announces its intelligence" toward "a product that simply knows who you should meet." The organizer dashboard now surfaces match outcomes directly on each event card. Returning attendees skip the full onboarding wizard and land on a single review screen pre-populated from their last event. And every user-facing string that named the matching mechanism has been rewritten in outcome language.

---

### New Features

#### Outcome Metrics on Event Cards
- Two stat badges appear beneath each event card's meta grid on the organizer dashboard: **"X connections made"** (total accepted matches at the event, covering both organizer-created and suggested-and-approved) and **"X suggestions waiting"** (unreviewed suggestions that haven't been accepted or denied yet)
- Waiting badge uses the primary accent color and a subtle pulsing dot when `> 0` — notification-badge style, unobtrusive but immediately readable; ticks down in real time as the organizer actions suggestions
- New batch endpoint `/api/events/organizer-stats?organizerId=X` returns `{ [eventId]: { connectionsMade, suggestionsWaiting } }` in a single request, polled every 15 seconds; one fetch powers every card instead of N per-event calls
- `pendingSuggestions` added to the per-event `/api/events/[id]/stats` response so the event detail page's stats cards stay in sync with the dashboard badges
- New `StatBadge` atom (`components/atoms/stat-badge/`) — bold tabular-nums count, small uppercase label, stable width so cards don't jump during loading

#### Persistent Suggestion Queue
- Rewrote the match-suggestion flow so generated pairs are persisted immediately as `match_suggestions` rows with `status='pending_review'`. Previously suggestions were ephemeral — regenerated from OpenAI on every modal open — which made any "waiting" count unmeasurable
- New `GET /api/events/[id]/admin/ai-suggestions` endpoint lists the pending queue with full attendee/give/dream hydration; the match modal loads it on open and only calls the generation endpoint when the queue is empty or the organizer asks for more
- Accept and deny routes now operate on `suggestionId` and mutate the existing row — the waiting count decrements correctly and no duplicate `approved`/`rejected` rows accumulate
- Generation filters against `pending_review` pairs in addition to `approved`/`rejected` ones, so topping up the queue never produces duplicates
- Match modal and dashboard badges invalidate each other's React Query keys on every accept/deny — the dashboard count reflects modal state within a tick, no wait for the next poll

#### Returning Attendee Flow
- When an existing Dream user joins a new event, the full 4-step onboarding wizard is replaced with a single review screen headed **"Is this still accurate?"** — profile (name, occupation, personal link, photo), Dreams, and Gives are all editable inline, with one **"Confirm and join {event}"** submit button
- New `GET /api/onboarding/[eventId]/prior-profile` endpoint: given a valid invite token, looks up prior `event_attendees` rows on the same email within the same tenant where `onboarding_completed=true`, and returns the most recent profile, Dreams, and Gives snapshot
- Tenant-scoped — no cross-tenant leakage; only completed prior onboardings qualify, so a user mid-flow on another event never pre-populates from stale half-typed data
- **"Start from scratch"** escape hatch seeds the full step-by-step wizard with the prior data so returning users can still walk through it if they prefer
- `/api/onboarding/[eventId]/complete` extended to accept an optional `existingPhotoUrl` in the profile JSON — when the returning attendee keeps their prior photo, the existing CDN URL is reused as-is with no re-upload
- New users with no prior completed onboarding go through the original 4-step wizard unchanged

#### Outcome-First Copy
- Full audit and rewrite of user-visible strings that named the matching mechanism
- Modal title: "AI Match Suggestions" → **"Suggested Matches"**
- Filled-state prompt: "Ranked by AI confidence. Accept or deny each suggestion." → **"Here's who you should introduce. Accept or deny each one."**
- Empty-state prompt: "Click below to generate AI-powered match suggestions for this event." → **"No suggestions waiting. Pull up some now."**
- Button states: "Generating…" / "Generate more" / "Get Suggestions" → **"One moment…" / "Find more" / "Show suggestions"**
- Removed the per-card `{N}% match` confidence pill entirely — the numeric score was the loudest algorithm surface on each row; ranking is preserved via sort order
- Activity feed and admin audit log labels dropped the AI prefix: **"AI suggestion accepted/rejected"** → **"Suggestion accepted/rejected"**; admin "accepted an AI suggestion in" → **"accepted a suggestion in"**
- App-wide metadata description: "Dream AI Event Matching Platform" → **"Dream — Know who you should meet."**
- Attendee match-card intro-draft error softened: "Draft could not be generated at this time…" → **"No draft available right now…"**
- Unused reusable panel's heading (`AISuggestionsPanel`) also updated to "Suggested matches" for consistency
- Internal identifiers (API route paths, `ACTIVITY_ACTIONS.MATCH_AI_ACCEPTED`, component file names, state variables) intentionally left alone — renaming them is a mechanical refactor with no user-visible effect

---

### Migrations

No SQL migrations required. `match_suggestions.status` has permitted `pending_review` since v1.0.0 — what changed is the flow now uses that state instead of treating the table as an approve/reject log only.

---

### New Environment Variables

None.

---

### Technical Notes

- **Batch vs per-event stats:** the dashboard uses a single `/api/events/organizer-stats` call powering all cards; the per-event detail page continues to use `/api/events/[id]/stats`. Both run filtered `count: 'exact', head: true` queries under the service-role admin client so RLS doesn't affect the counts
- **React Query invalidation graph:** accept/deny in the match modal invalidates both `queryKeys.events.stats(eventId)` and `queryKeys.events.organizerStats(user.id)`, so the per-event stats bar and the dashboard card badges both refresh without waiting for their next poll interval
- **Returning-user submit path reuses `/complete`:** the new review screen posts through the existing onboarding completion route, so activity logging (`ATTENDEE_ONBOARDING_COMPLETED`), the post-onboarding dashboard email, and the event attendee-cap check all fire identically to the full wizard
- **Prior-event photo reuse:** storing the existing CDN URL directly in the new `attendee_profiles.photo_url` avoids a re-upload round trip. Both events now reference the same photo URL — future profile photo edits only update the attendee's current event record, which is the intended behavior (per-event profile snapshots, not a global identity)
- **Confidence score deprecation:** the OpenAI response still includes `confidence` and suggestions are still sorted by it; the organizer just never sees the number. If a future release wants qualitative hints ("strong match" badge above a threshold), the data is already there

---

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
