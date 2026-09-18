-- Remove development seeds that reached production.
--
-- 1. The DREAMFREE coupon (100% off, seeded in the coupons migration with the
--    comment "remove before production") is a free-event backdoor.
-- 2. 20260402000022_seed_dummy_data.sql inserted 337 activity_log rows tied to
--    SprintX developer accounts and six test events. That migration file has
--    been deleted from the repo; this removes its rows wherever it ran.
--
-- Safe to run on a fresh database (no rows match) and on production.

DELETE FROM public.coupons WHERE code = 'DREAMFREE';

DELETE FROM public.activity_log
WHERE event_id IN (
  '01605a4d-4606-43f1-af09-e0b6a42a2346',
  '0265cbdf-1eca-4b55-8306-b292ad6bf38b',
  '43cee750-e2d6-4e55-a44f-2dc58990c7ab',
  '651cf7a9-bbdb-4eda-81ed-937bd4e3d903',
  'd36b02f3-befb-4b4e-8a67-84097df029e5',
  'ec1c795c-474c-436c-aef1-29d45adde495'
);
