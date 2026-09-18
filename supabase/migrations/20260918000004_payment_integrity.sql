-- Payment integrity.
--
-- Events could be activated three ways without paying: a client-callable
-- activate route that never checked Stripe, `status` passed straight through
-- organizer create and update, and a discount percent trusted from the
-- browser. The code now activates only from a verified Stripe intent.
--
-- 1. Record the SetupIntent used for 100% coupon activations, so every active
--    event has exactly one Stripe object behind it.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS stripe_setup_intent_id text;

-- 2. Nine events were active in production with no Stripe object behind them.
--    Langston confirmed on September 18, 2026 that none were legitimate.
--    Return them to draft. Attendees, dreams, gives, and matches are untouched.
UPDATE public.events
SET status = 'draft', payment_completed = false
WHERE status = 'active'
  AND stripe_payment_intent_id IS NULL
  AND stripe_setup_intent_id IS NULL;
