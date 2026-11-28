import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { verifyAdmin } from '@/lib/verify-admin';
import { logAuditEvent } from '@/lib/audit';

/**
 * Automated Pre-Visit WhatsApp Reminder Endpoint (Vercel Cron / Manual Admin Trigger)
 * Finds confirmed/scheduled site visits occurring within the next 1 to 3 hours
 * that have not yet received a reminder, and dispatches a reminder if within Meta's 24h window.
 */
async function runVisitReminders(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  const isCronAuth = !!cronSecret && authHeader === `Bearer ${cronSecret}`;
  const adminUserId = isCronAuth ? 'cron' : await verifyAdmin(req);

  if (!adminUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getSupabaseAdmin(req);
  const now = new Date();
  const windowStart = new Date(now.getTime() + 60 * 60 * 1000).toISOString();      // +1h
  const windowEnd = new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString();   // +3h

  try {
    const { data: visits, error } = await db
      .from('re_site_visits')
      .select('id, client_id, lead_id, property_id, scheduled_at, status, notes, re_buyer_leads(name, phone, last_inbound_at), re_properties(title)')
      .in('status', ['scheduled', 'confirmed'])
      .gte('scheduled_at', windowStart)
      .lte('scheduled_at', windowEnd)
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let sent = 0;
    let skipped = 0;

    for (const v of visits || []) {
      if (typeof v.notes === 'string' && v.notes.includes('[reminder_sent]')) {
        skipped++;
        continue;
      }

      const lead = v.re_buyer_leads as any;
      const prop = v.re_properties as any;
      const digits = String(lead?.phone || '').replace(/\D/g, '');
      const lastInbound = lead?.last_inbound_at ? new Date(lead.last_inbound_at).getTime() : 0;
      const within24h = lastInbound > 0 && Date.now() - lastInbound <= 24 * 60 * 60 * 1000;

      if (!digits || !within24h) {
        skipped++;
        continue;
      }

      const [{ data: clientRow }, { data: secretRow }] = await Promise.all([
        db.from('osmida_clients').select('name, whatsapp_phone_number_id, graph_api_version, waba_access_token, active').eq('id', v.client_id).maybeSingle(),
        db.from('osmida_client_secrets').select('waba_access_token').eq('client_id', v.client_id).maybeSingle(),
      ]);

      const token = secretRow?.waba_access_token || clientRow?.waba_access_token;
      const phoneId = clientRow?.whatsapp_phone_number_id;
      if (!clientRow?.active || !token || !phoneId) {
        skipped++;
        continue;
      }

      const timeLabel = new Date(v.scheduled_at).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      const msgText = `Namaskaram ${lead?.name || 'sir/madam'}, friendly reminder from ${clientRow.name}: your site visit to ${prop?.title || 'our venture'} is scheduled for today at ${timeLabel}. Reply here if you need directions!`;

      const waRes = await fetch(
        `https://graph.facebook.com/${clientRow.graph_api_version || 'v21.0'}/${phoneId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: digits,
            type: 'text',
            text: { preview_url: false, body: msgText },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (waRes.ok) {
        sent++;
        await db
          .from('re_site_visits')
          .update({ notes: `${v.notes ? `${v.notes} ` : ''}[reminder_sent]` })
          .eq('id', v.id);

        await logAuditEvent({
          clientId: v.client_id,
          action: 'visit_reminder_sent',
          entityType: 'visit',
          entityId: v.id,
          metadata: { phone: digits, scheduled_at: v.scheduled_at },
        });
      } else {
        skipped++;
      }
    }

    return NextResponse.json({ success: true, checked: (visits || []).length, sent, skipped });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Reminder job failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return runVisitReminders(req);
}

export async function POST(req: NextRequest) {
  return runVisitReminders(req);
}
