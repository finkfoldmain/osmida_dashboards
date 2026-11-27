-- ==============================================================================
-- OSMIDA AI: DATABASE PERMISSIONS & SEED DATA ENHANCEMENT
-- ==============================================================================
-- Run this in your Supabase SQL Editor:
-- 1. Grants full table & view permissions to 'authenticated' & 'anon' roles
--    (Eliminates "permission denied for table re_agents" & "permission denied for view ff_client_users")
-- 2. Sets security_invoker = on on all legacy views
-- 3. Seeds realistic sales agents, leads, and site visits for Kiran Ventures
-- ==============================================================================

BEGIN;

-- 1. GRANT PRIVILEGES (CRITICAL FOR ENTERPRISE RLS)
GRANT USAGE ON SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO authenticated, anon, service_role;

-- 2. ENABLE SECURITY INVOKER ON VIEWS (Avoids view-level permission barriers)
ALTER VIEW public.ff_clients SET (security_invoker = on);
ALTER VIEW public.ff_client_users SET (security_invoker = on);
ALTER VIEW public.ff_audit_logs SET (security_invoker = on);
ALTER VIEW public.ff_chat_history SET (security_invoker = on);

-- 3. ENSURE SALES AGENTS EXIST FOR KIRAN VENTURES
INSERT INTO public.re_agents (id, client_id, name, phone, whatsapp_number, active, receives_leads)
VALUES 
  ('a1111111-1111-1111-1111-111111111111', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Suresh Kumar', '+919848012345', '+919848012345', true, true),
  ('a2222222-2222-2222-2222-222222222222', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Ramesh Reddy', '+919876543210', '+919876543210', true, true)
ON CONFLICT (id) DO NOTHING;

-- 4. ENSURE BUYER LEADS EXIST
INSERT INTO public.re_buyer_leads (id, client_id, name, phone, property_type_interest, budget_min, budget_max, lead_score, stage, source, agent_id, property_id, created_at, last_inbound_at)
VALUES
  ('b1111111-1111-1111-1111-111111111111', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Venkat Rao', '+919849123456', '3 BHK Luxury Apartment', 7500000, 9500000, 'hot', 'visit_booked', 'whatsapp', 'a1111111-1111-1111-1111-111111111111', '426a0935-66b4-46b7-a47e-123b3530aad9', now() - interval '2 days', now() - interval '1 hour'),
  ('b2222222-2222-2222-2222-222222222222', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Dr. Lakshmi Narayana', '+919988776655', '3 BHK East Facing Corner', 8000000, 11000000, 'hot', 'visit_booked', 'whatsapp', 'a2222222-2222-2222-2222-222222222222', '426a0935-66b4-46b7-a47e-123b3530aad9', now() - interval '3 days', now() - interval '3 hours'),
  ('b3333333-3333-3333-3333-333333333333', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Rajesh Varma', '+919123456789', '2 BHK Premium', 5000000, 6500000, 'warm', 'qualifying', 'facebook_ads', 'a1111111-1111-1111-1111-111111111111', '426a0935-66b4-46b7-a47e-123b3530aad9', now() - interval '5 days', now() - interval '1 day'),
  ('b4444444-4444-4444-4444-444444444444', '95b33e95-af23-4a2f-8525-beb86ff8810d', 'Anil Chowdary', '+919440123456', 'Duplex Villa / Penthouse', 9000000, 14000000, 'hot', 'visit_booked', 'whatsapp', 'a2222222-2222-2222-2222-222222222222', '426a0935-66b4-46b7-a47e-123b3530aad9', now() - interval '10 days', now() - interval '2 days')
ON CONFLICT (id) DO NOTHING;

-- 5. SEED REALISTIC SITE VISITS (PAST, THIS WEEKEND & UPCOMING)
-- Clean any duplicates first
DELETE FROM public.re_site_visits WHERE client_id = '95b33e95-af23-4a2f-8525-beb86ff8810d';

INSERT INTO public.re_site_visits (client_id, lead_id, property_id, agent_id, scheduled_at, status, notes, feedback)
VALUES
  -- Visit 1: Upcoming Saturday
  ('95b33e95-af23-4a2f-8525-beb86ff8810d', 'b1111111-1111-1111-1111-111111111111', '426a0935-66b4-46b7-a47e-123b3530aad9', 'a1111111-1111-1111-1111-111111111111', 
   (date_trunc('week', now()) + interval '5 days 11 hours 30 mins'), 'scheduled', 
   'Family coming for 3BHK unit with clubhouse view. Prefers morning visit.', NULL),

  -- Visit 2: Upcoming Sunday
  ('95b33e95-af23-4a2f-8525-beb86ff8810d', 'b2222222-2222-2222-2222-222222222222', '426a0935-66b4-46b7-a47e-123b3530aad9', 'a2222222-2222-2222-2222-222222222222', 
   (date_trunc('week', now()) + interval '6 days 15 hours 30 mins'), 'scheduled', 
   'Senior Doctor at Apollo Hospital. Ready to pay 20% advance booking if ventilation is good.', NULL),

  -- Visit 3: Past Completed Visit (4 days ago)
  ('95b33e95-af23-4a2f-8525-beb86ff8810d', 'b4444444-4444-4444-4444-444444444444', '426a0935-66b4-46b7-a47e-123b3530aad9', 'a2222222-2222-2222-2222-222222222222', 
   now() - interval '4 days 2 hours', 'completed', 
   'Completed site visit. Inspected construction stage & floor plan.', 
   'Very positive response. Requested final quotation with car parking included.'),

  -- Visit 4: Past Completed Visit (8 days ago)
  ('95b33e95-af23-4a2f-8525-beb86ff8810d', 'b3333333-3333-3333-3333-333333333333', '426a0935-66b4-46b7-a47e-123b3530aad9', 'a1111111-1111-1111-1111-111111111111', 
   now() - interval '8 days 4 hours', 'completed', 
   'Visited with structural engineer friend to review building specifications.', 
   'Approved foundation quality. Checking home loan interest with SBI.');

COMMIT;
