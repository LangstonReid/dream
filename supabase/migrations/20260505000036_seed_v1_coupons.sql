-- ============================================================
-- Migration: Seed V1 launch coupon codes.
--   FIRSTDREAM   → 100% off (gifted access for early relationships)
--   EARLYACCESS  →  85% off (pilot-stage pricing)
--
-- The discount percentages live in code at app/api/coupons/validate/route.ts
-- (DISCOUNT_BY_CODE). This migration only ensures the coupon rows exist with
-- `is_active = true` so the validate flow accepts them.
-- ============================================================

INSERT INTO public.coupons (code, is_active, expires_at)
VALUES
  ('FIRSTDREAM',  TRUE, NULL),
  ('EARLYACCESS', TRUE, NULL)
ON CONFLICT (code) DO UPDATE
  SET is_active  = EXCLUDED.is_active,
      expires_at = EXCLUDED.expires_at;
