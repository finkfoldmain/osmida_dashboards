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
    // 1. Get all clients from osmida_clients (fallback to ff_clients or anonDb)
    let clientsRes = await db
      .from('osmida_clients')
      .select('id, name, city, active, created_at')
      .order('created_at', { ascending: false });

    if (!clientsRes.data || clientsRes.data.length === 0) {
      const anonRes = await anonDb
        .from('osmida_clients')
        .select('id, name, city, active, created_at')
        .order('created_at', { ascending: false });
      if (anonRes.data && anonRes.data.length > 0) {
        clientsRes = anonRes;
      } else {
        clientsRes = await db
          .from('ff_clients')
          .select('id, name, city, active, created_at')
          .order('created_at', { ascending: false });
      }
    }

    const clients = clientsRes.data || [];

    // 2. Get lead counts per client
    let { data: leadCounts } = await db
      .from('re_buyer_leads')
      .select('client_id');

    if (!leadCounts || leadCounts.length === 0) {
      const { data: anonLeads } = await anonDb.from('re_buyer_leads').select('client_id');
      if (anonLeads && anonLeads.length > 0) leadCounts = anonLeads;
    }

    // 3. Get hot lead counts per client
    let { data: hotLeads } = await db
      .from('re_buyer_leads')
      .select('client_id')
      .eq('lead_score', 'hot');

    if (!hotLeads || hotLeads.length === 0) {
      const { data: anonHot } = await anonDb.from('re_buyer_leads').select('client_id').eq('lead_score', 'hot');
      if (anonHot && anonHot.length > 0) hotLeads = anonHot;
    }

    // 4. Get visit counts per client
    let { data: visitCounts } = await db
      .from('re_site_visits')
      .select('client_id');

    if (!visitCounts || visitCounts.length === 0) {
      const { data: anonVisits } = await anonDb.from('re_site_visits').select('client_id');
      if (anonVisits && anonVisits.length > 0) visitCounts = anonVisits;
    }

    // 5. Get user counts per client
    let userCountsRes = await db
      .from('osmida_client_users')
      .select('client_id');

    if (userCountsRes.error || !userCountsRes.data || userCountsRes.data.length === 0) {
      userCountsRes = await db
        .from('ff_client_users')
        .select('client_id');
    }

    const userCounts = userCountsRes.data || [];

    // Aggregate
    const countBy = (arr: { client_id: string }[] | null, clientId: string) =>
      arr?.filter((r) => r.client_id === clientId).length ?? 0;

    const enriched = clients.map((c) => ({
      ...c,
      total_leads: countBy(leadCounts, c.id),
      hot_leads: countBy(hotLeads, c.id),
      total_visits: countBy(visitCounts, c.id),
      users: countBy(userCounts, c.id),
    }));

    const totals = {
      total_clients: clients.length,
      active_clients: clients.filter((c) => c.active).length,
      total_leads: leadCounts?.length ?? 0,
      total_hot_leads: hotLeads?.length ?? 0,
      total_visits: visitCounts?.length ?? 0,
      total_users: userCounts?.length ?? 0,
    };

    return NextResponse.json({ clients: enriched, totals });
  } catch (err: any) {
    console.error('Admin overview API error:', err);
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
