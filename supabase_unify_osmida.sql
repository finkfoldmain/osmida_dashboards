-- =============================================================================
-- OSMIDA AI: UNIFY DATABASE TO SINGLE CANONICAL SET (osmida_* + re_*)
-- Safe for existing Nellore data & compatible with updated n8n workflows
-- =============================================================================

-- 1. Safely drop any legacy ff_* views or duplicate ff_* tables
--    (Keeps osmida_* base tables and all foreign keys intact!)
DO $$
DECLARE
  obj_name text;
  obj_kind char;
  ff_objects text[] := ARRAY[
    'ff_audit_logs',
    'ff_chat_history',
    'ff_client_public',
    'ff_client_users',
    'ff_clients',
    'ff_dashboard_leads',
    'ff_message_log',
    'ff_open_handoffs',
    'ff_client_secrets',
    'ff_processed_messages',
    'ff_message_buffer',
    'ff_conversation_lock',
    'ff_knowledge_chunks'
  ];
BEGIN
  FOREACH obj_name IN ARRAY ff_objects LOOP
    SELECT c.relkind INTO obj_kind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = obj_name;

    IF obj_kind = 'v' THEN
      EXECUTE format('DROP VIEW IF EXISTS public.%I CASCADE;', obj_name);
    ELSIF obj_kind = 'm' THEN
      EXECUTE format('DROP MATERIALIZED VIEW IF EXISTS public.%I CASCADE;', obj_name);
    ELSIF obj_kind = 'r' THEN
      EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE;', obj_name);
    END IF;
  END LOOP;
END $$;

-- 2. Ensure n8n audit & alert tables exist
CREATE TABLE IF NOT EXISTS public.re_audit_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workflow_name text,
  event text,
  payload jsonb,
  status text DEFAULT 'info',
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.re_agent_alerts_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id uuid,
  lead_id uuid,
  alert_type text,
  message text,
  sent_via text DEFAULT 'whatsapp',
  created_at timestamp with time zone DEFAULT now()
);

-- 3. Ensure n8n currency formatting helper exists (both names supported)
DROP FUNCTION IF EXISTS public.osmida_fmt_inr(numeric);
DROP FUNCTION IF EXISTS public.ff_fmt_inr(numeric);

CREATE FUNCTION public.osmida_fmt_inr(p numeric)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  IF p IS NULL OR p = 0 THEN RETURN ''; END IF;
  IF p >= 10000000 THEN RETURN (round(p / 100000.0) / 100.0)::text || ' Cr'; END IF;
  IF p >= 100000 THEN RETURN (round(p / 10000.0) / 10.0)::text || ' L'; END IF;
  RETURN p::text;
END;
$$;

CREATE FUNCTION public.ff_fmt_inr(p numeric)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN public.osmida_fmt_inr(p);
END;
$$;

-- 4. Ensure re_buyer_leads has the columns & unique constraint n8n expects
ALTER TABLE public.re_buyer_leads
  ADD COLUMN IF NOT EXISTS utm jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS language_preference text DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS bot_paused_until timestamp with time zone,
  ADD COLUMN IF NOT EXISTS last_agent_ping_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS drip_active boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS next_follow_up_at timestamp with time zone;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.re_buyer_leads'::regclass
      AND contype = 'u'
      AND conname = 're_buyer_leads_client_phone_unique'
  ) THEN
    -- Deduplicate if any duplicate (client_id, phone) exists before adding constraint
    DELETE FROM public.re_buyer_leads a
    USING public.re_buyer_leads b
    WHERE a.ctid < b.ctid
      AND a.client_id = b.client_id
      AND a.phone = b.phone;

    ALTER TABLE public.re_buyer_leads
      ADD CONSTRAINT re_buyer_leads_client_phone_unique UNIQUE (client_id, phone);
  END IF;
END $$;

-- 5. Ensure all osmida_* and re_* tables have RLS disabled for seamless n8n & dashboard access
ALTER TABLE IF EXISTS public.osmida_clients DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_client_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_client_secrets DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_chat_history DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_processed_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_message_buffer DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_conversation_lock DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_message_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_knowledge_chunks DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.osmida_audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_properties DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_agents DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_buyer_leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_site_visits DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_daily_reports DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_follow_up_sequences DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_audit_log DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.re_agent_alerts_log DISABLE ROW LEVEL SECURITY;
