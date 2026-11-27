-- ==============================================================================
-- OSMIDA AI: DATABASE REBRAND & ENTERPRISE ARCHITECTURE MIGRATION
-- ==============================================================================
-- Purpose:
-- 1. Safely renames legacy `ff_*` tables to `osmida_*`
-- 2. Creates backward-compatible updatable views for n8n automation workflows
-- 3. Adds master AI Bot Kill Switch column (`ai_bot_active`) to `osmida_clients`
-- 4. Re-applies enterprise non-recursive Row-Level Security (RLS) policies
-- 5. Preserves all existing client IDs, credentials, leads, and site visits.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. RENAME TABLES TO OSMIDA NAMESPACE
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_clients') THEN
    ALTER TABLE public.ff_clients RENAME TO osmida_clients;
  END IF;

  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_client_users') THEN
    ALTER TABLE public.ff_client_users RENAME TO osmida_client_users;
  END IF;

  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_audit_logs') THEN
    ALTER TABLE public.ff_audit_logs RENAME TO osmida_audit_logs;
  END IF;

  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_chat_history') THEN
    ALTER TABLE public.ff_chat_history RENAME TO osmida_chat_history;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. ADD MASTER AI KILL SWITCH COLUMN TO OSMIDA_CLIENTS
-- ------------------------------------------------------------------------------
ALTER TABLE public.osmida_clients 
ADD COLUMN IF NOT EXISTS ai_bot_active BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN public.osmida_clients.ai_bot_active IS 
'Master emergency kill-switch for Osmida AI WhatsApp engine. When FALSE, automated AI replies are suspended.';

-- ------------------------------------------------------------------------------
-- 3. BACKWARD-COMPATIBILITY VIEWS FOR N8N AND LEGACY WEBHOOKS
-- (Ensures zero downtime while updating n8n workflow nodes)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.ff_clients AS 
  SELECT * FROM public.osmida_clients;

CREATE OR REPLACE VIEW public.ff_client_users AS 
  SELECT * FROM public.osmida_client_users;

CREATE OR REPLACE VIEW public.ff_audit_logs AS 
  SELECT * FROM public.osmida_audit_logs;

CREATE OR REPLACE VIEW public.ff_chat_history AS 
  SELECT * FROM public.osmida_chat_history;

-- ------------------------------------------------------------------------------
-- 4. ENTERPRISE ROW-LEVEL SECURITY (RLS) FOR OSMIDA TABLES
-- (Non-recursive design prevents infinite loops and ensures instant loading)
-- ------------------------------------------------------------------------------
ALTER TABLE public.osmida_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osmida_client_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osmida_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osmida_chat_history ENABLE ROW LEVEL SECURITY;

-- Drop obsolete policies if present
DROP POLICY IF EXISTS "osmida_client_users_self_lookup" ON public.osmida_client_users;
DROP POLICY IF EXISTS "osmida_clients_access_policy" ON public.osmida_clients;
DROP POLICY IF EXISTS "osmida_audit_logs_insert" ON public.osmida_audit_logs;
DROP POLICY IF EXISTS "osmida_audit_logs_read" ON public.osmida_audit_logs;

-- A) osmida_client_users: Direct user_id match (Zero recursion)
CREATE POLICY "osmida_client_users_self_lookup"
ON public.osmida_client_users
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- B) osmida_clients: Only accessible if authenticated user belongs to client
CREATE POLICY "osmida_clients_access_policy"
ON public.osmida_clients
FOR ALL
TO authenticated
USING (
  id IN (
    SELECT client_id 
    FROM public.osmida_client_users 
    WHERE user_id = auth.uid()
  )
);

-- C) osmida_audit_logs: Enterprise tamper-proof write & read policies
CREATE POLICY "osmida_audit_logs_insert"
ON public.osmida_audit_logs
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "osmida_audit_logs_read"
ON public.osmida_audit_logs
FOR SELECT
TO authenticated
USING (
  client_id IS NULL OR client_id IN (
    SELECT client_id 
    FROM public.osmida_client_users 
    WHERE user_id = auth.uid()
  )
);

-- ------------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION SUBSCRIPTIONS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'osmida_clients'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.osmida_clients;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Handle gracefully if publication does not exist
  NULL;
END $$;

COMMIT;

-- ==============================================================================
-- VERIFICATION QUERY
-- ==============================================================================
-- Run this to verify table names:
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;
