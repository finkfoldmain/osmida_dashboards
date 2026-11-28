-- ==============================================================================
-- OSMIDA AI — ENTERPRISE ROW-LEVEL SECURITY (RLS) HARDENING SCRIPT
-- ==============================================================================
-- Run this in Supabase SQL Editor right before production multi-builder launch.
-- NOTE:
--   1. n8n connects via direct Postgres ('postgres' role) -> bypasses RLS.
--   2. Next.js API routes use SUPABASE_SERVICE_ROLE_KEY -> bypasses RLS.
--   3. Browser client (anon key + user JWT) -> strictly isolated by tenant!
-- ==============================================================================

-- 1. Non-recursive SECURITY DEFINER helpers (prevents infinite recursion on osmida_client_users)
CREATE OR REPLACE FUNCTION public.osmida_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() ->> 'email') = 'kirankumarkotapuri200@gmail.com'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') IN ('osmida_admin', 'finkfold_admin', 'admin')
    OR EXISTS (
      SELECT 1 FROM public.osmida_client_users
      WHERE user_id = auth.uid()
        AND role IN ('osmida_admin', 'finkfold_admin', 'admin')
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.osmida_my_client_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT client_id
      FROM public.osmida_client_users
      WHERE user_id = auth.uid()
    ),
    '{}'::uuid[]
  );
$$;

-- 2. Lock down osmida_client_secrets (ZERO browser access; service_role & postgres only)
ALTER TABLE IF EXISTS public.osmida_client_secrets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "deny_all_client_secrets" ON public.osmida_client_secrets;
-- No permissive policies = authenticated/anon users cannot read/write secrets at all.

-- 3. osmida_client_users (users can read their own mapping; admins can read all)
ALTER TABLE IF EXISTS public.osmida_client_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "read_own_client_users" ON public.osmida_client_users;
CREATE POLICY "read_own_client_users" ON public.osmida_client_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.osmida_is_admin());

-- 4. osmida_clients
ALTER TABLE IF EXISTS public.osmida_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_read_clients" ON public.osmida_clients;
CREATE POLICY "tenant_read_clients" ON public.osmida_clients
  FOR SELECT TO authenticated
  USING (public.osmida_is_admin() OR id = ANY(public.osmida_my_client_ids()));

DROP POLICY IF EXISTS "tenant_update_clients" ON public.osmida_clients;
CREATE POLICY "tenant_update_clients" ON public.osmida_clients
  FOR UPDATE TO authenticated
  USING (public.osmida_is_admin() OR id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR id = ANY(public.osmida_my_client_ids()));

-- 5. re_buyer_leads
ALTER TABLE IF EXISTS public.re_buyer_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_all_leads" ON public.re_buyer_leads;
CREATE POLICY "tenant_all_leads" ON public.re_buyer_leads
  FOR ALL TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

-- 6. re_site_visits
ALTER TABLE IF EXISTS public.re_site_visits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_all_visits" ON public.re_site_visits;
CREATE POLICY "tenant_all_visits" ON public.re_site_visits
  FOR ALL TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

-- 7. re_properties & re_property_media
ALTER TABLE IF EXISTS public.re_properties ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_all_properties" ON public.re_properties;
CREATE POLICY "tenant_all_properties" ON public.re_properties
  FOR ALL TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

ALTER TABLE IF EXISTS public.re_property_media ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_all_property_media" ON public.re_property_media;
CREATE POLICY "tenant_all_property_media" ON public.re_property_media
  FOR ALL TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

-- 8. re_agents
ALTER TABLE IF EXISTS public.re_agents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_all_agents" ON public.re_agents;
CREATE POLICY "tenant_all_agents" ON public.re_agents
  FOR ALL TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()))
  WITH CHECK (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

-- 9. osmida_message_log & osmida_chat_history
ALTER TABLE IF EXISTS public.osmida_message_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_read_message_log" ON public.osmida_message_log;
CREATE POLICY "tenant_read_message_log" ON public.osmida_message_log
  FOR SELECT TO authenticated
  USING (public.osmida_is_admin() OR client_id = ANY(public.osmida_my_client_ids()));

ALTER TABLE IF EXISTS public.osmida_chat_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tenant_read_chat_history" ON public.osmida_chat_history;
CREATE POLICY "tenant_read_chat_history" ON public.osmida_chat_history
  FOR SELECT TO authenticated
  USING (
    public.osmida_is_admin()
    OR EXISTS (
      SELECT 1 FROM unnest(public.osmida_my_client_ids()) AS cid
      WHERE session_id LIKE (cid::text || ':%')
    )
    OR EXISTS (
      SELECT 1 FROM public.re_buyer_leads l
      WHERE l.id::text = session_id
        AND l.client_id = ANY(public.osmida_my_client_ids())
    )
  );

-- 10. re_audit_log (authenticated users can insert audit events; admins can read all)
ALTER TABLE IF EXISTS public.re_audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_insert_audit" ON public.re_audit_log;
CREATE POLICY "auth_insert_audit" ON public.re_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "admin_read_audit" ON public.re_audit_log;
CREATE POLICY "admin_read_audit" ON public.re_audit_log
  FOR SELECT TO authenticated
  USING (public.osmida_is_admin());
