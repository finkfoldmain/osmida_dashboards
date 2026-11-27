import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { verifyAdmin } from '@/lib/verify-admin';

export async function GET(req: NextRequest) {
  const adminUserId = await verifyAdmin(req);
  if (!adminUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = getSupabaseAdmin(req);
  const anonDb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  );

  try {
    // Get recent leads across ALL clients (last 50)
    let { data: leads } = await db
      .from('re_buyer_leads')
      .select('id, name, phone, lead_score, source, stage, created_at, client_id, property_type_interest')
      .order('created_at', { ascending: false })
      .limit(50);

    if (!leads || leads.length === 0) {
      const { data: anonLeads } = await anonDb
        .from('re_buyer_leads')
        .select('id, name, phone, lead_score, source, stage, created_at, client_id, property_type_interest')
        .order('created_at', { ascending: false })
        .limit(50);
      if (anonLeads) leads = anonLeads;
    }

    // Get client names for mapping
    let clientsRes = await db
      .from('osmida_clients')
      .select('id, name');

    if (!clientsRes.data || clientsRes.data.length === 0) {
      const { data: anonClients } = await anonDb.from('osmida_clients').select('id, name');
      if (anonClients && anonClients.length > 0) {
        clientsRes = { data: anonClients, error: null } as any;
      } else {
        clientsRes = await db
          .from('ff_clients')
          .select('id, name');
      }
    }

    const clients = clientsRes.data || [];
    const clientMap = new Map(clients.map((c) => [c.id, c.name]));

    const enriched = (leads ?? []).map((l) => ({
      ...l,
      client_name: clientMap.get(l.client_id) ?? 'Unknown',
    }));

    return NextResponse.json({ leads: enriched });
  } catch (err: any) {
    console.error('Recent leads error:', err);
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
