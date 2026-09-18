-- Seed for a fresh (staging or local) database. Never run against production.
-- One organizer, one draft event, and the host's own dreams and gives, so the
-- app has something real on screen the first time it boots. Idempotent.

-- Organizer auth user. The on_auth_user_created trigger creates users_profiles.
insert into auth.users (id, email, encrypted_password, raw_user_meta_data, created_at, updated_at)
values (
  '11111111-1111-4111-8111-111111111111',
  'organizer@example.com',
  crypt('dream-staging-password', gen_salt('bf')),
  '{"name":"Staging Organizer"}'::jsonb,
  now(), now()
)
on conflict (id) do nothing;

insert into public.users_profiles (id, email, name, user_role, tenant_id)
values ('11111111-1111-4111-8111-111111111111', 'organizer@example.com', 'Staging Organizer', 'organizer', '11111111-1111-4111-8111-111111111111')
on conflict (id) do update set user_role = excluded.user_role, tenant_id = excluded.tenant_id;

insert into public.events (id, tenant_id, organizer_id, name, description, category, status, host_name, event_date, location, match_delivery_timing, matching_mode)
values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  'Founders Dinner: Autumn Table',
  'A small dinner for founders who are building something and need one specific thing this season.',
  'dinner',
  'draft',
  'Edge Dinner Club',
  '2026-10-15',
  'Los Angeles',
  'before_during',
  'pre_event'
)
on conflict (id) do nothing;

-- The host joins their own event so the room is never empty.
insert into public.event_attendees (id, event_id, tenant_id, name, email, token, token_expires_at, onboarding_completed, onboarding_completed_at)
values (
  '33333333-3333-4333-8333-333333333333',
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Staging Organizer',
  'organizer@example.com',
  'seed-host-token-not-for-login',
  now() + interval '30 days',
  true,
  now()
)
on conflict (id) do nothing;

insert into public.attendee_profiles (attendee_id, event_id, full_name, occupation, one_liner)
values ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 'Staging Organizer', 'Host', 'Runs the dinner.')
on conflict do nothing;

insert into public.dreams (event_id, tenant_id, attendee_id, description, category, tags)
values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
   'I want to meet two founders who have run a paid community for more than a year, to compare notes on retention.', 'Learning', array['community','retention']),
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
   'I am looking for a venue partner in Los Angeles who can host 40 people once a month.', 'Partners', array['venue','los angeles']);

insert into public.gives (event_id, tenant_id, attendee_id, description, category, tags)
values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
   'I can introduce you to three angels who back consumer companies. I have raised from all three.', 'Intro', array['angels','consumer']),
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
   'I can give you a seat at the next dinner and a five-minute slot to ask the room for what you need.', 'Stage', array['dinner','stage']);
