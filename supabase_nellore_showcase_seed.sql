-- ==============================================================================
-- OSMIDA AI: COMPLETE CLEAN DATABASE RESET & NELLORE SHOWCASE SEED
-- ==============================================================================
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- 1. Cleans out all old test data & removes admin@finkfold.com
-- 2. Sets kirankumarkotapuri200@gmail.com as the Master Platform Admin with password: Range@28
-- 3. Creates 2 fresh Nellore Builders: Kotapuri Constructions & Yasaswini Infra
-- 4. Creates 4 prime Nellore Ventures with real photos, pricing & amenities
-- 5. Allocates 4 Project Managers and 8 Sales Agents across the projects
-- 6. Generates realistic Nellore buyer leads, WhatsApp conversations, & scheduled site visits
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. PURGE OLD DATA & TEST CLIENTS
-- ------------------------------------------------------------------------------
TRUNCATE TABLE 
  public.re_site_visits,
  public.re_follow_up_sequences,
  public.re_daily_reports,
  public.osmida_chat_history,
  public.osmida_message_log,
  public.osmida_message_buffer,
  public.osmida_conversation_lock,
  public.osmida_audit_logs,
  public.re_buyer_leads,
  public.osmida_client_users,
  public.osmida_client_secrets,
  public.re_properties,
  public.re_agents,
  public.osmida_clients
CASCADE;

DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 're_lead_conversations') THEN
    TRUNCATE TABLE public.re_lead_conversations CASCADE;
  END IF;
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'ff_client_users') THEN
    TRUNCATE TABLE public.ff_client_users CASCADE;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. ADMIN CREDENTIALS CONFIGURATION (Clean DELETE then INSERT)
-- ------------------------------------------------------------------------------
DELETE FROM auth.users WHERE email IN (
  'admin@finkfold.com',
  'kirankumarkotapuri200@gmail.com',
  'v.subbaiah@kotapuri.com',
  'srinivas.chennu@kotapuri.com',
  'bhanu.reddy@yasaswiniinfra.com',
  'radhika.k@yasaswiniinfra.com'
);

INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  role,
  aud
) VALUES (
  'a0000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'kirankumarkotapuri200@gmail.com',
  crypt('Range@28', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"],"role":"osmida_admin"}'::jsonb,
  '{"name":"Kiran Kumar Kotapuri","role":"osmida_admin"}'::jsonb,
  now(),
  now(),
  'authenticated',
  'authenticated'
);

-- ------------------------------------------------------------------------------
-- 3. CREATE 2 NELLORE BUILDERS (osmida_clients)
-- ------------------------------------------------------------------------------
-- Client 1: Kotapuri Constructions & Developers (Owner: Kiran Kotapuri)
INSERT INTO public.osmida_clients (
  id,
  name,
  whatsapp_phone_number_id,
  city,
  business_profile,
  active,
  ai_bot_active,
  created_at
) VALUES (
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'Kotapuri Constructions & Developers',
  '919848011111',
  'Nellore',
  '{"company": "Kotapuri Constructions", "owner": "Kiran Kotapuri", "city": "Nellore", "specialty": "Luxury High-Rises & Gated Villas in Prime Nellore Hubs"}'::jsonb,
  true,
  true,
  now() - interval '30 days'
);

-- Client 2: Yasaswini Infra & Estates (Owner: Yasaswini)
INSERT INTO public.osmida_clients (
  id,
  name,
  whatsapp_phone_number_id,
  city,
  business_profile,
  active,
  ai_bot_active,
  created_at
) VALUES (
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'Yasaswini Infra & Estates',
  '919848022222',
  'Nellore',
  '{"company": "Yasaswini Infra", "owner": "Yasaswini", "city": "Nellore", "specialty": "Premium Lakeview Apartments & CRDA Approved Plotted Townships"}'::jsonb,
  true,
  true,
  now() - interval '25 days'
);

-- Register Master Admin in osmida_client_users
INSERT INTO public.osmida_client_users (user_id, client_id, role)
VALUES ('a0000000-0000-0000-0000-000000000001'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'osmida_admin');

-- ------------------------------------------------------------------------------
-- 4. CREATE 8 SALES AGENTS (4 for Kotapuri, 4 for Yasaswini)
-- ------------------------------------------------------------------------------
-- Kotapuri Agents
INSERT INTO public.re_agents (id, client_id, name, phone, whatsapp_number, city, active, receives_leads) VALUES
('a1111111-1111-1111-1111-111111111111'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'Suresh Kumar Mekala', '+919848012345', '+919848012345', 'Nellore', true, true),
('a2222222-2222-2222-2222-222222222222'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'Ramesh Reddy Polamreddy', '+919876543210', '+919876543210', 'Nellore', true, true),
('a3333333-3333-3333-3333-333333333333'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'Kalyan Chakravarthy', '+919849155667', '+919849155667', 'Nellore', true, true),
('a4444444-4444-4444-4444-444444444444'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'Prasad Varma', '+919440288990', '+919440288990', 'Nellore', true, true);

-- Yasaswini Agents
INSERT INTO public.re_agents (id, client_id, name, phone, whatsapp_number, city, active, receives_leads) VALUES
('a5555555-5555-5555-5555-555555555555'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'Arjun Naidu', '+919908034567', '+919908034567', 'Nellore', true, true),
('a6666666-6666-6666-6666-666666666666'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'Sneha Latha', '+919866123456', '+919866123456', 'Nellore', true, true),
('a7777777-7777-7777-7777-777777777777'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'Sudheer Babu Kothapalli', '+919441177889', '+919441177889', 'Nellore', true, true),
('a8888888-8888-8888-8888-888888888888'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'Manikanta Chowdary', '+919700344556', '+919700344556', 'Nellore', true, true);

-- ------------------------------------------------------------------------------
-- 5. CREATE 4 PRIME NELLORE VENTURES (re_properties)
-- ------------------------------------------------------------------------------
-- Kotapuri Project 1: Kotapuri Royal Heights in Magunta Layout
INSERT INTO public.re_properties (
  id,
  client_id,
  title,
  property_type,
  area,
  price_min,
  price_max,
  bhk_config,
  sqft,
  price_per_sqft,
  status,
  photo_urls,
  rera_number,
  description,
  amenities,
  created_at
) VALUES (
  'd1111111-1111-1111-1111-111111111111'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'Kotapuri Royal Heights',
  'apartment',
  'Magunta Layout, Nellore',
  6500000,
  11500000,
  '2 & 3 BHK Luxury Residences',
  1650,
  4800,
  'available',
  ARRAY[
    'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1000&q=80',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80'
  ],
  'AP-RERA-NLR-2024-0012',
  'Ultra-premium luxury apartments located in the heart of Magunta Layout, Nellore with 100% Vastu compliance and state-of-the-art rooftop club house.',
  ARRAY['Covered Car Parking', '100% Vastu', 'Rooftop Swimming Pool', 'Solar Water Heating', '24/7 Security CCTV', 'Intercom'],
  now() - interval '20 days'
);

-- Kotapuri Project 2: Kotapuri Grand Palm Villas on Kanuparthipadu Bypass
INSERT INTO public.re_properties (
  id,
  client_id,
  title,
  property_type,
  area,
  price_min,
  price_max,
  bhk_config,
  sqft,
  price_per_sqft,
  status,
  photo_urls,
  rera_number,
  description,
  amenities,
  created_at
) VALUES (
  'd2222222-2222-2222-2222-222222222222'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'Kotapuri Grand Palm Villas',
  'villa',
  'Kanuparthipadu Bypass, Nellore',
  13500000,
  24000000,
  '3 & 4 BHK Duplex Luxury Villas',
  2800,
  5800,
  'few_units_left',
  ARRAY[
    'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1000&q=80',
    'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1000&q=80'
  ],
  'AP-RERA-NLR-2024-0045',
  'Signature gated villa enclave on NH-16 Kanuparthipadu Bypass Road with private landscaped gardens, clubhouse, and multi-tier security.',
  ARRAY['Private Lawns', 'Clubhouse & Gym', 'Grand Entrance Arch', 'Underground Cabling', '40ft BT Roads', 'Water Treatment Plant'],
  now() - interval '18 days'
);

-- Yasaswini Project 1: Yasaswini Serenity Enclave in Haranathapuram
INSERT INTO public.re_properties (
  id,
  client_id,
  title,
  property_type,
  area,
  price_min,
  price_max,
  bhk_config,
  sqft,
  price_per_sqft,
  status,
  photo_urls,
  rera_number,
  description,
  amenities,
  created_at
) VALUES (
  'd3333333-3333-3333-3333-333333333333'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'Yasaswini Serenity Enclave',
  'apartment',
  'Haranathapuram, Nellore',
  8500000,
  14500000,
  '3 BHK Exclusive Corner Homes',
  2100,
  5200,
  'available',
  ARRAY[
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80',
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80'
  ],
  'AP-RERA-NLR-2024-0089',
  'Boutique luxury residences in Haranathapuram close to Childrens Park with modern glass facade and private elevators.',
  ARRAY['Private Elevator Access', 'Gym & Aerobics Deck', 'EV Charging Points', 'Rainwater Harvesting', 'Marble Flooring'],
  now() - interval '15 days'
);

-- Yasaswini Project 2: Yasaswini Green Meadows Township on Chintareddypalem / Podalakur Rd
INSERT INTO public.re_properties (
  id,
  client_id,
  title,
  property_type,
  area,
  price_min,
  price_max,
  bhk_config,
  sqft,
  price_per_sqft,
  status,
  photo_urls,
  rera_number,
  description,
  amenities,
  created_at
) VALUES (
  'd4444444-4444-4444-4444-444444444444'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'Yasaswini Green Meadows Township',
  'plot',
  'Chintareddypalem, Nellore',
  3200000,
  7500000,
  '150, 200 & 300 Sq. Yards Villa Plots',
  1800,
  2100,
  'few_units_left',
  ARRAY[
    'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80',
    'https://images.unsplash.com/photo-1592595896551-12b371d546d5?auto=format&fit=crop&w=1000&q=80'
  ],
  'AP-CRDA-NLR-2024-0122',
  'CRDA-approved mega plotted township adjacent to Narayana Medical College corridor on Podalakur Road. 100% clear title with spot registration.',
  ARRAY['CRDA Approved', 'Underground Drainage', 'Avenue Plantation', 'Childrens Play Area', 'Compound Wall Layout'],
  now() - interval '12 days'
);

-- ------------------------------------------------------------------------------
-- 6. ALLOCATE 4 PROJECT MANAGERS (osmida_client_users)
-- ------------------------------------------------------------------------------
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, role, aud)
VALUES
('e1111111-1111-1111-1111-111111111111'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'v.subbaiah@kotapuri.com', crypt('Subbaiah@123', gen_salt('bf')), now(), '{"role":"manager"}'::jsonb, '{"name":"Venkata Subbaiah"}'::jsonb, now(), now(), 'authenticated', 'authenticated'),
('e2222222-2222-2222-2222-222222222222'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'srinivas.chennu@kotapuri.com', crypt('Srinivas@123', gen_salt('bf')), now(), '{"role":"manager"}'::jsonb, '{"name":"Srinivasa Rao Chennu"}'::jsonb, now(), now(), 'authenticated', 'authenticated'),
('e3333333-3333-3333-3333-333333333333'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'bhanu.reddy@yasaswiniinfra.com', crypt('Bhanu@123', gen_salt('bf')), now(), '{"role":"manager"}'::jsonb, '{"name":"Bhanu Prakash Reddy"}'::jsonb, now(), now(), 'authenticated', 'authenticated'),
('e4444444-4444-4444-4444-444444444444'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'radhika.k@yasaswiniinfra.com', crypt('Radhika@123', gen_salt('bf')), now(), '{"role":"manager"}'::jsonb, '{"name":"Radhika Krishna"}'::jsonb, now(), now(), 'authenticated', 'authenticated');

-- Map Managers to Ventures in osmida_client_users
INSERT INTO public.osmida_client_users (user_id, client_id, role, property_id) VALUES
('e1111111-1111-1111-1111-111111111111'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'manager', 'd1111111-1111-1111-1111-111111111111'::uuid),
('e2222222-2222-2222-2222-222222222222'::uuid, 'c1111111-1111-1111-1111-111111111111'::uuid, 'manager', 'd2222222-2222-2222-2222-222222222222'::uuid),
('e3333333-3333-3333-3333-333333333333'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'manager', 'd3333333-3333-3333-3333-333333333333'::uuid),
('e4444444-4444-4444-4444-444444444444'::uuid, 'c2222222-2222-2222-2222-222222222222'::uuid, 'manager', 'd4444444-4444-4444-4444-444444444444'::uuid);

-- ------------------------------------------------------------------------------
-- 7. CREATE 8 REALISTIC NELLORE BUYER LEADS (re_buyer_leads)
-- ------------------------------------------------------------------------------
-- Kotapuri Leads
INSERT INTO public.re_buyer_leads (
  id, client_id, agent_id, property_id, name, phone, email,
  budget_min, budget_max, property_type_interest, lead_score, source, stage,
  created_at, last_inbound_at
) VALUES
(
  'b1111111-1111-1111-1111-111111111111'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'a1111111-1111-1111-1111-111111111111'::uuid,
  'd1111111-1111-1111-1111-111111111111'::uuid,
  'Dr. Lakshmi Narayana',
  '+919848011223',
  'dr.narayana.nlr@gmail.com',
  8500000, 11500000,
  '3 BHK East Facing Corner',
  'hot', 'whatsapp', 'visit_booked',
  now() - interval '2 days', now() - interval '1 hour'
),
(
  'b2222222-2222-2222-2222-222222222222'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'a3333333-3333-3333-3333-333333333333'::uuid,
  'd2222222-2222-2222-2222-222222222222'::uuid,
  'Venkat Rao',
  '+919989045612',
  'venkat.rao.usa@gmail.com',
  15000000, 20000000,
  '3 BHK Luxury Villa with Lawn',
  'hot', 'whatsapp', 'qualifying',
  now() - interval '3 days', now() - interval '4 hours'
),
(
  'b3333333-3333-3333-3333-333333333333'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'a4444444-4444-4444-4444-444444444444'::uuid,
  'd2222222-2222-2222-2222-222222222222'::uuid,
  'Rajesh Varma',
  '+919440178923',
  'rajesh.varma.aqua@yahoo.com',
  18000000, 24000000,
  '4 BHK Triplex Grand Villa',
  'hot', 'facebook_ads', 'visit_booked',
  now() - interval '4 days', now() - interval '18 hours'
),
(
  'b4444444-4444-4444-4444-444444444444'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'a2222222-2222-2222-2222-222222222222'::uuid,
  'd1111111-1111-1111-1111-111111111111'::uuid,
  'P. Sridhar Reddy',
  '+919849233445',
  'sridhar.reddy77@gmail.com',
  7000000, 8500000,
  '2 BHK Premium Apartment',
  'warm', 'website', 'new',
  now() - interval '5 days', now() - interval '2 days'
);

-- Yasaswini Leads
INSERT INTO public.re_buyer_leads (
  id, client_id, agent_id, property_id, name, phone, email,
  budget_min, budget_max, property_type_interest, lead_score, source, stage,
  created_at, last_inbound_at
) VALUES
(
  'b5555555-5555-5555-5555-555555555555'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'a5555555-5555-5555-5555-555555555555'::uuid,
  'd3333333-3333-3333-3333-333333333333'::uuid,
  'Dr. Anil Chowdary',
  '+919949122334',
  'anil.chowdary.cardio@gmail.com',
  9500000, 13000000,
  '3 BHK Haranathapuram Corner Home',
  'hot', 'whatsapp', 'visit_booked',
  now() - interval '1 day', now() - interval '30 minutes'
),
(
  'b6666666-6666-6666-6666-666666666666'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'a7777777-7777-7777-7777-777777777777'::uuid,
  'd4444444-4444-4444-4444-444444444444'::uuid,
  'Siva Kumar Reddy',
  '+919848877665',
  'siva.reddy.business@gmail.com',
  4000000, 6000000,
  '200 Sq. Yards East Facing Villa Plot',
  'hot', 'whatsapp', 'qualifying',
  now() - interval '2 days', now() - interval '5 hours'
),
(
  'b7777777-7777-7777-7777-777777777777'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'a8888888-8888-8888-8888-888888888888'::uuid,
  'd4444444-4444-4444-4444-444444444444'::uuid,
  'Praveen Kumar',
  '+919966554433',
  'praveen.tech@outlook.com',
  5000000, 7500000,
  '300 Sq. Yards Corner Plot near Medical College',
  'warm', 'google_ads', 'qualifying',
  now() - interval '3 days', now() - interval '1 day'
),
(
  'b8888888-8888-8888-8888-888888888888'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'a6666666-6666-6666-6666-666666666666'::uuid,
  'd3333333-3333-3333-3333-333333333333'::uuid,
  'K. Madhuri',
  '+919703445566',
  'madhuri.k@gmail.com',
  11000000, 14000000,
  '3 BHK Haranathapuram with Private Balcony',
  'hot', 'whatsapp', 'visit_booked',
  now() - interval '4 days', now() - interval '2 hours'
);

-- ------------------------------------------------------------------------------
-- 8. SCHEDULED SITE VISITS (re_site_visits)
-- ------------------------------------------------------------------------------
INSERT INTO public.re_site_visits (
  id, client_id, lead_id, property_id, agent_id, scheduled_at, status, notes
) VALUES
-- Kotapuri Visits
(
  'f1111111-1111-1111-1111-111111111111'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'b1111111-1111-1111-1111-111111111111'::uuid,
  'd1111111-1111-1111-1111-111111111111'::uuid,
  'a1111111-1111-1111-1111-111111111111'::uuid,
  date_trunc('day', now()) + interval '11 hours 30 minutes',
  'confirmed',
  'Doctor arriving with family to inspect 3 BHK 4th floor corner flat. Keep brochure ready.'
),
(
  'f2222222-2222-2222-2222-222222222222'::uuid,
  'c1111111-1111-1111-1111-111111111111'::uuid,
  'b3333333-3333-3333-3333-333333333333'::uuid,
  'd2222222-2222-2222-2222-222222222222'::uuid,
  'a4444444-4444-4444-4444-444444444444'::uuid,
  date_trunc('day', now()) + interval '1 day 16 hours',
  'confirmed',
  'Aquaculture exporter wants walk-through of the 4 BHK sample villa and private pool layout.'
),
-- Yasaswini Visits
(
  'f3333333-3333-3333-3333-333333333333'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'b5555555-5555-5555-5555-555555555555'::uuid,
  'd3333333-3333-3333-3333-333333333333'::uuid,
  'a5555555-5555-5555-5555-555555555555'::uuid,
  date_trunc('day', now()) + interval '14 hours 30 minutes',
  'confirmed',
  'Dr. Anil Chowdary visiting Haranathapuram site between surgery shifts. High conversion potential.'
),
(
  'f4444444-4444-4444-4444-444444444444'::uuid,
  'c2222222-2222-2222-2222-222222222222'::uuid,
  'b8888888-8888-8888-8888-888888888888'::uuid,
  'd3333333-3333-3333-3333-333333333333'::uuid,
  'a6666666-6666-6666-6666-666666666666'::uuid,
  date_trunc('day', now()) + interval '2 days 10 hours',
  'confirmed',
  'Client requesting review of structural stability certificate & floor layout options.'
);

-- ------------------------------------------------------------------------------
-- 9. REALISTIC WHATSAPP CHAT CONVERSATIONS
-- ------------------------------------------------------------------------------
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 're_lead_conversations') THEN
    INSERT INTO public.re_lead_conversations (lead_id, client_id, context, last_message_at) VALUES
    (
      'b1111111-1111-1111-1111-111111111111'::uuid,
      'c1111111-1111-1111-1111-111111111111'::uuid,
      '[
        {"role": "user", "content": "Hi, I am looking for a 3 BHK in Magunta Layout, Nellore. What is the price?", "sender_type": "buyer", "timestamp": "2026-11-26T10:15:00Z"},
        {"role": "assistant", "content": "Namaste Dr. Lakshmi Narayana! In Kotapuri Royal Heights, Magunta Layout, our luxury 3 BHK homes range from ₹85 Lakhs to ₹1.15 Cr (1800–2100 sq.ft) with 100% Vastu and rooftop amenities. When would be a good time to view the sample flat?", "sender_type": "ai_bot", "timestamp": "2026-11-26T10:15:18Z"},
        {"role": "user", "content": "Can I visit today around 11:30 AM? My wife and I are free.", "sender_type": "buyer", "timestamp": "2026-11-27T08:30:00Z"},
        {"role": "assistant", "content": "Excellent! Your site visit is confirmed for today at 11:30 AM. Our Senior Property Specialist Suresh Kumar (+91 98480 12345) will welcome you at the Magunta Layout site office.", "sender_type": "ai_bot", "timestamp": "2026-11-27T08:30:25Z"}
      ]'::jsonb,
      now() - interval '1 hour'
    ),
    (
      'b5555555-5555-5555-5555-555555555555'::uuid,
      'c2222222-2222-2222-2222-222222222222'::uuid,
      '[
        {"role": "user", "content": "Hello, saw your Yasaswini Serenity Enclave project near Haranathapuram Childrens Park. Are corner units available?", "sender_type": "buyer", "timestamp": "2026-11-26T14:20:00Z"},
        {"role": "assistant", "content": "Hello Dr. Anil Chowdary! Yes, we have two exclusive corner 3 BHK units remaining on the 3rd and 5th floors with three-side open ventilation and EV charging parking bays.", "sender_type": "ai_bot", "timestamp": "2026-11-26T14:20:22Z"},
        {"role": "user", "content": "Sounds great. I will drop by today afternoon at 2:30 PM.", "sender_type": "buyer", "timestamp": "2026-11-27T09:10:00Z"},
        {"role": "assistant", "content": "Confirmed! Site visit scheduled for today at 2:30 PM with Mr. Arjun Naidu. Location link sent to your WhatsApp.", "sender_type": "ai_bot", "timestamp": "2026-11-27T09:10:30Z"}
      ]'::jsonb,
      now() - interval '30 minutes'
    );
  END IF;
END $$;

-- Also insert into osmida_chat_history
INSERT INTO public.osmida_chat_history (session_id, message, created_at) VALUES
('b1111111-1111-1111-1111-111111111111', '{"role":"user","content":"Hi, I am looking for a 3 BHK in Magunta Layout, Nellore. What is the price?"}'::jsonb, now() - interval '1 hour'),
('b1111111-1111-1111-1111-111111111111', '{"role":"assistant","content":"Namaste Dr. Lakshmi Narayana! In Kotapuri Royal Heights, Magunta Layout, our luxury 3 BHK homes range from ₹85 Lakhs to ₹1.15 Cr (1800–2100 sq.ft) with 100% Vastu and rooftop amenities. When would be a good time to view the sample flat?"}'::jsonb, now() - interval '59 minutes'),
('b5555555-5555-5555-5555-555555555555', '{"role":"user","content":"Hello, saw your Yasaswini Serenity Enclave project near Haranathapuram Childrens Park. Are corner units available?"}'::jsonb, now() - interval '30 minutes'),
('b5555555-5555-5555-5555-555555555555', '{"role":"assistant","content":"Hello Dr. Anil Chowdary! Yes, we have two exclusive corner 3 BHK units remaining on the 3rd and 5th floors with three-side open ventilation and EV charging parking bays."}'::jsonb, now() - interval '29 minutes');

-- ------------------------------------------------------------------------------
-- 10. UNRESTRICTED PERMISSIONS & RLS CONFIGURATION
-- ------------------------------------------------------------------------------
ALTER TABLE public.osmida_clients DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_properties DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_agents DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_buyer_leads DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.re_site_visits DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.osmida_client_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.osmida_chat_history DISABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 're_lead_conversations') THEN
    ALTER TABLE public.re_lead_conversations DISABLE ROW LEVEL SECURITY;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, anon, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, anon, service_role;

COMMIT;
