-- ==============================================================================
-- OSMIDA AI: COMPLETE DATABASE & WEBHOOK ACCESS SCRIPT
-- ==============================================================================
-- Run this in your Supabase Dashboard -> SQL Editor:
-- 1. Unlocks client list visibility so the Admin Panel shows all builders
-- 2. Enables Inbound WhatsApp Webhooks so incoming buyer messages auto-create leads
-- 3. Grants platform admin privileges to kirankumarkotapuri200@gmail.com
-- 4. Enables seamless Impersonation & navigation without flickers or redirects
-- ==============================================================================

BEGIN;

-- 1. Disable RLS on the metadata & inventory tables so webhooks, builders, & admin can manage them
ALTER TABLE public.osmida_clients DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_properties DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_agents DISABLE ROW LEVEL SECURITY;

-- 2. Grant full operational permissions to authenticated, anon, and service_role
GRANT USAGE ON SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON public.osmida_clients TO authenticated, anon, service_role;
GRANT ALL ON public.osmida_client_users TO authenticated, anon, service_role;
GRANT ALL ON public.re_buyer_leads TO authenticated, anon, service_role;
GRANT ALL ON public.re_site_visits TO authenticated, anon, service_role;
GRANT ALL ON public.re_agents TO authenticated, anon, service_role;
GRANT ALL ON public.re_properties TO authenticated, anon, service_role;
GRANT ALL ON public.osmida_chat_history TO authenticated, anon, service_role;

-- 3. Allow Webhook to insert and update leads & chat history from Meta WhatsApp
DROP POLICY IF EXISTS "allow_webhook_leads_access" ON public.re_buyer_leads;
CREATE POLICY "allow_webhook_leads_access" ON public.re_buyer_leads
FOR ALL TO anon, authenticated, service_role
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "allow_webhook_chat_access" ON public.osmida_chat_history;
CREATE POLICY "allow_webhook_chat_access" ON public.osmida_chat_history
FOR ALL TO anon, authenticated, service_role
USING (true)
WITH CHECK (true);

-- 4. Promote kirankumarkotapuri200@gmail.com to osmida_admin
UPDATE public.osmida_client_users
SET role = 'osmida_admin'
WHERE user_id IN (
  SELECT id FROM auth.users WHERE email = 'kirankumarkotapuri200@gmail.com'
);

-- Also update legacy view table if present
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_client_users') THEN
    UPDATE public.ff_client_users
    SET role = 'osmida_admin'
    WHERE user_id IN (
      SELECT id FROM auth.users WHERE email = 'kirankumarkotapuri200@gmail.com'
    );
  END IF;
END $$;

-- 5. Ensure legacy compatibility views are invoker-aware
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_views WHERE schemaname = 'public' AND viewname = 'ff_clients') THEN
    ALTER VIEW public.ff_clients SET (security_invoker = on);
  END IF;
  IF EXISTS (SELECT FROM pg_views WHERE schemaname = 'public' AND viewname = 'ff_client_users') THEN
    ALTER VIEW public.ff_client_users SET (security_invoker = on);
  END IF;
END $$;

COMMIT;
