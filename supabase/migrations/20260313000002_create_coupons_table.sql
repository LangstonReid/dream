-- ============================================================
-- Migration: Create coupons table
-- ============================================================

CREATE TABLE IF NOT EXISTS public.coupons (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT        NOT NULL UNIQUE,
  is_active   BOOLEAN     NOT NULL DEFAULT true,
  expires_at  TIMESTAMPTZ,                                       -- NULL = never expires
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Row Level Security ──────────────────────────────────────

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- All authenticated users can SELECT coupons (needed to validate on apply)
CREATE POLICY "Authenticated users can validate coupons"
  ON public.coupons FOR SELECT
  TO authenticated
  USING (true);

-- Only super admins can INSERT coupons
CREATE POLICY "Super admin can create coupons"
  ON public.coupons FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

-- Only super admins can UPDATE coupons
CREATE POLICY "Super admin can update coupons"
  ON public.coupons FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

-- Only super admins can DELETE coupons
CREATE POLICY "Super admin can delete coupons"
  ON public.coupons FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

-- ── Seed a test coupon for development ─────────────────────
-- Remove this before going to production!
INSERT INTO public.coupons (code, is_active, expires_at)
VALUES ('DREAMFREE', true, NULL)
ON CONFLICT (code) DO NOTHING;
