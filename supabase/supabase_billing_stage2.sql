-- ==============================================================================
-- OSMIDA AI — STAGE 2: SAAS BILLING, PLANS & MRR TRACKING
-- ==============================================================================
-- Run once in Supabase SQL Editor. Safe to re-run (IF NOT EXISTS).
-- ==============================================================================

ALTER TABLE public.osmida_clients
  ADD COLUMN IF NOT EXISTS plan_name text DEFAULT 'growth',
  ADD COLUMN IF NOT EXISTS monthly_fee integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS renewal_date date;

-- Set default active plan for C.V. Associates if not yet configured
UPDATE public.osmida_clients
SET
  plan_name = COALESCE(NULLIF(plan_name, ''), 'growth'),
  billing_status = COALESCE(NULLIF(billing_status, ''), 'active'),
  renewal_date = COALESCE(renewal_date, (CURRENT_DATE + INTERVAL '30 days')::date)
WHERE id = 'c2222222-2222-2222-2222-222222222222'::uuid;
