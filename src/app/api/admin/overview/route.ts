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
      .select('id, name, city, active, ai_bot_active, whatsapp_phone_number_id, waba_access_token, openai_api_key, plan_name, monthly_fee, billing_status, renewal_date, created_at')
      .order('created_at', { ascending: false });

    if (!clientsRes.data || clientsRes.data.length === 0) {
      const anonRes = await anonDb
        .from('osmida_clients')
        .select('id, name, city, active, ai_bot_active, whatsapp_phone_number_id, waba_access_token, openai_api_key, plan_name, monthly_fee, billing_status, renewal_date, created_at')
        .order('created_at', { ascending: false });
      if (anonRes.data && anonRes.data.length > 0) {
        clientsRes = anonRes;
      } else {
        const ffRes = await db
          .from('ff_clients')
          .select('id, name, city, active, created_at')
          .order('created_at', { ascending: false });
        clientsRes = ffRes as any;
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

    // 6. Secrets health, 30-day message volume, and system alerts
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [secretsRes, msgs30dRes, failedMsgsRes, auditAlertsRes, allAuditRes] = await Promise.all([
      db.from('osmida_client_secrets').select('client_id, waba_access_token, openai_api_key'),
      db.from('osmida_message_log').select('client_id').gte('created_at', thirtyDaysAgo),
      db.from('osmida_message_log').select('id, client_id, phone, msg_type, error, created_at').eq('status', 'failed').order('created_at', { ascending: false }).limit(20),
      db.from('re_audit_log').select('id, workflow_name, event, payload, status, created_at').in('status', ['error', 'warning']).order('created_at', { ascending: false }).limit(20),
      db.from('re_audit_log').select('id, workflow_name, event, payload, status, created_at').order('created_at', { ascending: false }).limit(40),
    ]);

    const secretMap = new Map<string, { has_waba: boolean; has_openai: boolean }>();
    for (const s of secretsRes.data || []) {
      secretMap.set(s.client_id, {
        has_waba: !!s.waba_access_token,
        has_openai: !!s.openai_api_key,
      });
    }

    const clientNameMap = new Map(clients.map((c) => [c.id, c.name]));

    // Aggregate
    const countBy = (arr: { client_id: string }[] | null, clientId: string) =>
      arr?.filter((r) => r.client_id === clientId).length ?? 0;

    const enriched = clients.map((c: any) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      active: c.active,
      whatsapp_phone_number_id: c.whatsapp_phone_number_id,
      created_at: c.created_at,
      ai_bot_active: c.ai_bot_active !== false,
      plan_name: c.plan_name || 'growth',
      monthly_fee: Number(c.monthly_fee) || 0,
      billing_status: c.billing_status || 'active',
      renewal_date: c.renewal_date || null,
      has_waba_token: secretMap.get(c.id)?.has_waba || !!c.waba_access_token,
      has_openai_key: secretMap.get(c.id)?.has_openai || !!c.openai_api_key,
      msgs_30d: countBy(msgs30dRes.data, c.id),
      total_leads: countBy(leadCounts, c.id),
      hot_leads: countBy(hotLeads, c.id),
      total_visits: countBy(visitCounts, c.id),
      users: countBy(userCounts, c.id),
    }));

    const systemAlerts = [
      ...(failedMsgsRes.data || []).map((m: any) => ({
        id: `msg-${m.id}`,
        source: 'whatsapp_send',
        severity: 'error',
        client_name: clientNameMap.get(m.client_id) || 'Unknown Builder',
        event: `WhatsApp ${m.msg_type || 'message'} failed (${m.phone || ''})`,
        detail: m.error || 'Delivery failed',
        created_at: m.created_at,
      })),
      ...(auditAlertsRes.data || []).map((a: any) => ({
        id: `audit-${a.id}`,
        source: a.workflow_name || 'system',
        severity: a.status || 'warning',
        client_name: a.payload?.client_name || 'Platform / n8n',
        event: a.event,
        detail: typeof a.payload === 'string' ? a.payload : JSON.stringify(a.payload || {}).slice(0, 180),
        created_at: a.created_at,
      })),
    ]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 30);

    const totals = {
      total_clients: clients.length,
      active_clients: clients.filter((c) => c.active).length,
      total_mrr: enriched
        .filter((c) => c.active && c.billing_status !== 'suspended')
        .reduce((sum, c) => sum + (Number(c.monthly_fee) || 0), 0),
      overdue_clients: enriched.filter((c) => c.billing_status === 'overdue').length,
      total_leads: leadCounts?.length ?? 0,
      total_hot_leads: hotLeads?.length ?? 0,
      total_visits: visitCounts?.length ?? 0,
      total_users: userCounts?.length ?? 0,
      msgs_30d: msgs30dRes.data?.length ?? 0,
      open_alerts: systemAlerts.length,
    };

    return NextResponse.json({
      clients: enriched,
      totals,
      alerts: systemAlerts,
      auditLogs: allAuditRes.data || [],
    });
  } catch (err: any) {
    console.error('Admin overview API error:', err);
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
