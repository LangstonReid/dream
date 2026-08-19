-- ============================================================
-- Migration: Seed activity_log with real user & event data
-- ============================================================
-- Uses actual user IDs and event IDs from the database.
-- Safe to re-run (ON CONFLICT DO NOTHING).
-- ============================================================
--
-- Users referenced:
--   d8911cc0  ahmed.tahir@sprintx.net
--   041b634f  azzaid999@gmail.com
--   8479cc94  zaidhere08@gmail.com
--   602d1279  azzzaid99@gmail.com
--   a8e590b1  ahmad.kamran@sprintx.net
--   e5f33244  abdullahqazi932@gmail.com
--   613068f6  you@examle.com
--
-- Events referenced (active/named events only):
--   0265cbdf  Dream Summit 2026         (organizer: ahmed.tahir)
--   01605a4d  Phd in Philosophy         (organizer: ahmed.tahir)
--   651cf7a9  Qawali Night              (organizer: zaidhere08)
--   ec1c795c  seminar regarding UI/UX   (organizer: zaidhere08)
--   43cee750  Seminar                   (organizer: azzaid999)
--   d36b02f3  AI seminar                (organizer: zaidhere08)
-- ============================================================

INSERT INTO public.activity_log (id, event_id, user_id, action, metadata, created_at)
VALUES

  -- Dream Summit 2026
  (
    'dd000001-0000-0000-0000-000000000001',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'created_event',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Dream Summit 2026"}',
    '2026-03-17 07:32:49+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000002',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'invited_attendees',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Dream Summit 2026", "count": 18}',
    '2026-03-17 09:15:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000003',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'onboarding_completed',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "Dream Summit 2026"}',
    '2026-03-19 06:20:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000004',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'e5f33244-06d6-4eff-ae3f-25f1ea875768',
    'onboarding_completed',
    '{"actor_email": "abdullahqazi932@gmail.com", "event_name": "Dream Summit 2026"}',
    '2026-03-19 18:45:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000005',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'match_created',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Dream Summit 2026"}',
    '2026-03-20 10:00:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000006',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'match_accepted',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "Dream Summit 2026"}',
    '2026-03-20 11:30:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000007',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'match_created',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Dream Summit 2026"}',
    '2026-03-21 09:00:00+00'
  ),
  (
    'dd000001-0000-0000-0000-000000000008',
    '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
    'e5f33244-06d6-4eff-ae3f-25f1ea875768',
    'match_declined',
    '{"actor_email": "abdullahqazi932@gmail.com", "event_name": "Dream Summit 2026"}',
    '2026-03-21 14:00:00+00'
  ),

  -- Phd in Philosophy
  (
    'dd000002-0000-0000-0000-000000000001',
    '01605a4d-4606-43f1-af09-e0b6a42a2346',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'created_event',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Phd in Philosophy"}',
    '2026-03-31 07:08:16+00'
  ),
  (
    'dd000002-0000-0000-0000-000000000002',
    '01605a4d-4606-43f1-af09-e0b6a42a2346',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'invited_attendees',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Phd in Philosophy", "count": 10}',
    '2026-03-31 08:00:00+00'
  ),
  (
    'dd000002-0000-0000-0000-000000000003',
    '01605a4d-4606-43f1-af09-e0b6a42a2346',
    '602d1279-b79b-4e7a-a553-fb312a670a32',
    'onboarding_completed',
    '{"actor_email": "azzzaid99@gmail.com", "event_name": "Phd in Philosophy"}',
    '2026-03-31 09:30:00+00'
  ),
  (
    'dd000002-0000-0000-0000-000000000004',
    '01605a4d-4606-43f1-af09-e0b6a42a2346',
    'd8911cc0-ab95-467e-8704-5bdb6453a3c0',
    'match_created',
    '{"actor_email": "ahmed.tahir@sprintx.net", "event_name": "Phd in Philosophy"}',
    '2026-04-01 10:00:00+00'
  ),
  (
    'dd000002-0000-0000-0000-000000000005',
    '01605a4d-4606-43f1-af09-e0b6a42a2346',
    '602d1279-b79b-4e7a-a553-fb312a670a32',
    'match_accepted',
    '{"actor_email": "azzzaid99@gmail.com", "event_name": "Phd in Philosophy"}',
    '2026-04-01 11:15:00+00'
  ),

  -- Qawali Night
  (
    'dd000003-0000-0000-0000-000000000001',
    '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'created_event',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "Qawali Night"}',
    '2026-03-17 08:53:14+00'
  ),
  (
    'dd000003-0000-0000-0000-000000000002',
    '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'invited_attendees',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "Qawali Night", "count": 8}',
    '2026-03-17 10:00:00+00'
  ),
  (
    'dd000003-0000-0000-0000-000000000003',
    '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'onboarding_completed',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "Qawali Night"}',
    '2026-03-17 12:00:00+00'
  ),
  (
    'dd000003-0000-0000-0000-000000000004',
    '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'match_created',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "Qawali Night"}',
    '2026-03-17 14:00:00+00'
  ),
  (
    'dd000003-0000-0000-0000-000000000005',
    '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'match_accepted',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "Qawali Night"}',
    '2026-03-17 15:30:00+00'
  ),

  -- seminar regarding the UI/UX
  (
    'dd000004-0000-0000-0000-000000000001',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'created_event',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-19 14:42:07+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000002',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'invited_attendees',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "seminar regarding the UI/UX", "count": 15}',
    '2026-03-19 15:00:00+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000003',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    'e5f33244-06d6-4eff-ae3f-25f1ea875768',
    'onboarding_completed',
    '{"actor_email": "abdullahqazi932@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-19 18:40:00+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000004',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    '602d1279-b79b-4e7a-a553-fb312a670a32',
    'onboarding_completed',
    '{"actor_email": "azzzaid99@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-19 19:00:00+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000005',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'match_created',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-20 09:00:00+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000006',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    'e5f33244-06d6-4eff-ae3f-25f1ea875768',
    'match_declined',
    '{"actor_email": "abdullahqazi932@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-20 10:30:00+00'
  ),
  (
    'dd000004-0000-0000-0000-000000000007',
    'ec1c795c-474c-436c-aef1-29d45adde495',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'attendee_deleted',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "seminar regarding the UI/UX"}',
    '2026-03-21 08:00:00+00'
  ),

  -- Seminar (azzaid999)
  (
    'dd000005-0000-0000-0000-000000000001',
    '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
    '041b634f-6e10-44d8-9cc6-e9d29c5141d0',
    'created_event',
    '{"actor_email": "azzaid999@gmail.com", "event_name": "Seminar"}',
    '2026-03-19 06:24:35+00'
  ),
  (
    'dd000005-0000-0000-0000-000000000002',
    '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
    '041b634f-6e10-44d8-9cc6-e9d29c5141d0',
    'invited_attendees',
    '{"actor_email": "azzaid999@gmail.com", "event_name": "Seminar", "count": 20}',
    '2026-03-19 07:00:00+00'
  ),
  (
    'dd000005-0000-0000-0000-000000000003',
    '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
    '613068f6-6a1e-4d6f-987a-0946bcbee9c9',
    'onboarding_completed',
    '{"actor_email": "you@examle.com", "event_name": "Seminar"}',
    '2026-03-20 08:30:00+00'
  ),
  (
    'dd000005-0000-0000-0000-000000000004',
    '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
    '041b634f-6e10-44d8-9cc6-e9d29c5141d0',
    'match_created',
    '{"actor_email": "azzaid999@gmail.com", "event_name": "Seminar"}',
    '2026-03-20 11:00:00+00'
  ),
  (
    'dd000005-0000-0000-0000-000000000005',
    '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
    '613068f6-6a1e-4d6f-987a-0946bcbee9c9',
    'match_accepted',
    '{"actor_email": "you@examle.com", "event_name": "Seminar"}',
    '2026-03-20 12:15:00+00'
  ),

  -- AI seminar (zaidhere08)
  (
    'dd000006-0000-0000-0000-000000000001',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'created_event',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "AI seminar"}',
    '2026-03-25 08:34:01+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000002',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'invited_attendees',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "AI seminar", "count": 12}',
    '2026-03-25 09:00:00+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000003',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'onboarding_completed',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "AI seminar"}',
    '2026-03-25 10:00:00+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000004',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    '041b634f-6e10-44d8-9cc6-e9d29c5141d0',
    'onboarding_completed',
    '{"actor_email": "azzaid999@gmail.com", "event_name": "AI seminar"}',
    '2026-03-25 10:30:00+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000005',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    '8479cc94-63ca-4e1b-98a4-52be4f6c7bc3',
    'match_created',
    '{"actor_email": "zaidhere08@gmail.com", "event_name": "AI seminar"}',
    '2026-03-25 11:00:00+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000006',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    'a8e590b1-3051-45cb-84e3-70233b790441',
    'match_accepted',
    '{"actor_email": "ahmad.kamran@sprintx.net", "event_name": "AI seminar"}',
    '2026-03-25 12:00:00+00'
  ),
  (
    'dd000006-0000-0000-0000-000000000007',
    'd36b02f3-befb-4b4e-8a67-84097df029e5',
    '041b634f-6e10-44d8-9cc6-e9d29c5141d0',
    'match_declined',
    '{"actor_email": "azzaid999@gmail.com", "event_name": "AI seminar"}',
    '2026-03-25 13:30:00+00'
  )

ON CONFLICT (id) DO NOTHING;
