import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { logAuditEvent } from '@/lib/audit';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Pre-approved Meta WhatsApp templates for re-engaging leads past 24h
export const APPROVED_TEMPLATES = [
  {
    id: 'site_visit_reminder',
    title: 'Site Visit Confirmation & Directions',
    category: 'UTILITY',
    text: 'Hi {name}, we are looking forward to welcoming you for your site visit. Please let us know if you need any directions or wish to adjust your timing.',
  },
  {
    id: 'price_sheet_brochure',
    title: 'Updated Pricing Sheet & Floor Plans',
    category: 'MARKETING',
    text: 'Hi {name}, here is the latest pricing sheet and floor plan breakdown for your review. Would you like to schedule a quick walk-through?',
  },
  {
    id: 'callback_request',
    title: 'Follow-Up: Quick Callback Request',
    category: 'UTILITY',
    text: 'Hello {name}, our property specialist tried reaching out regarding your requirements. What is a convenient time for a brief 2-minute call?',
  },
  {
    id: 'booking_offer',
    title: 'Exclusive Pre-Launch / Booking Benefit',
    category: 'MARKETING',
    text: 'Greetings {name}! We have a limited-period booking benefit on select units. Reply to this message to receive the complete offer details.',
  },
];

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '').trim();

    if (!token) {
      return NextResponse.json({ error: 'Missing authorization token' }, { status: 401 });
    }

    // Authenticate user via Supabase
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    }

    const body = await req.json();
    const { leadId, message, templateId, templateParams } = body;

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    // 1. Fetch the lead record
    const { data: lead, error: leadErr } = await userClient
      .from('re_buyer_leads')
      .select('id, name, phone, client_id, last_inbound_at, bot_paused, stage')
      .eq('id', leadId)
      .single();

    if (leadErr || !lead) {
      return NextResponse.json({ error: 'Lead not found or access denied' }, { status: 404 });
    }

    // 2. Evaluate Meta 24-Hour Customer Care Window
    const now = new Date();
    const lastInbound = lead.last_inbound_at ? new Date(lead.last_inbound_at) : null;
    const diffMs = lastInbound ? now.getTime() - lastInbound.getTime() : Infinity;
    const diffHours = diffMs / (1000 * 60 * 60);
    const isWithin24Hours = diffHours <= 24;
    const hoursRemaining = isWithin24Hours ? Math.max(0, 24 - diffHours) : 0;

    // 3. Determine message content & validity
    let finalMessage = (message || '').trim();
    let selectedTemplate = null;

    if (templateId) {
      selectedTemplate = APPROVED_TEMPLATES.find((t) => t.id === templateId);
      if (!selectedTemplate) {
        return NextResponse.json({ error: 'Invalid templateId selected' }, { status: 400 });
      }
      // Fill in template variables (e.g. {name})
      finalMessage = selectedTemplate.text.replace('{name}', lead.name || 'there');
    } else if (!isWithin24Hours) {
      // Past 24h: Meta strictly requires an approved template
      return NextResponse.json(
        {
          error: 'META_WINDOW_EXPIRED',
          message:
            'Meta 24-hour service window has expired. A pre-approved WhatsApp Template is required to contact this customer.',
          isWithin24Hours: false,
          hoursRemaining: 0,
          approvedTemplates: APPROVED_TEMPLATES,
        },
        { status: 400 }
      );
    }

    if (!finalMessage) {
      return NextResponse.json({ error: 'Message content cannot be empty' }, { status: 400 });
    }

    // 4. Append to Conversation History (using n8n's "client_id:wa_from" session_id so bot memory stays in sync)
    const newContextEntry = {
      role: 'assistant',
      sender_type: 'human_agent',
      content: finalMessage,
      timestamp: now.toISOString(),
      template_name: selectedTemplate?.id || null,
      meta_window_status: isWithin24Hours ? 'within_24h_session' : 'template_re_engagement',
    };

    const dbAdmin = getSupabaseAdmin(req);
    const digitsOnly = (lead.phone || '').replace(/\D/g, '');
    const sessionKey = digitsOnly ? `${lead.client_id}:${digitsOnly}` : lead.id;

    try {
      await dbAdmin.from('osmida_chat_history').insert({
        session_id: sessionKey,
        message: {
          type: 'ai',
          role: 'assistant',
          sender_type: 'human_agent',
          content: finalMessage,
          template_name: selectedTemplate?.id || null,
        },
        created_at: now.toISOString(),
      });
    } catch (chatErr) {
      console.warn('Could not insert into osmida_chat_history:', chatErr);
    }

    // 5. Fetch client credentials & pause settings, then auto-pause AI bot (with 24h safety timeout)
    const { data: clientCreds } = await dbAdmin
      .from('osmida_clients')
      .select('whatsapp_phone_number_id, waba_access_token, graph_api_version, template_language, handoff_pause_hours')
      .eq('id', lead.client_id)
      .maybeSingle();

    const pauseHours = Number(clientCreds?.handoff_pause_hours) > 0 ? Number(clientCreds?.handoff_pause_hours) : 24;
    const pausedUntil = new Date(now.getTime() + pauseHours * 60 * 60 * 1000).toISOString();

    await dbAdmin
      .from('re_buyer_leads')
      .update({
        bot_paused: true,
        bot_paused_until: pausedUntil,
        handoff_reason: 'Sales representative sent manual WhatsApp message',
        handoff_at: now.toISOString(),
        last_contacted_at: now.toISOString(),
      })
      .eq('id', lead.id);

    // 6. Dispatch Directly via Meta WhatsApp Cloud API (using client's saved phone_number_id & token)
    let dispatchStatus = 'simulated';
    let waMessageId: string | null = null;
    let sendError: string | null = null;

    const { data: secretCreds } = await dbAdmin
      .from('osmida_client_secrets')
      .select('waba_access_token')
      .eq('client_id', lead.client_id)
      .maybeSingle();

    const waToken = secretCreds?.waba_access_token || clientCreds?.waba_access_token;
    const phoneNumberId = clientCreds?.whatsapp_phone_number_id;
    const graphVersion = clientCreds?.graph_api_version || 'v21.0';

    if (waToken && phoneNumberId && digitsOnly) {
      try {
        const waRes = await fetch(`https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${waToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: digitsOnly,
            type: 'text',
            text: { preview_url: false, body: finalMessage.slice(0, 4000) },
          }),
        });
        const waJson = await waRes.json();
        if (waRes.ok && waJson?.messages?.[0]?.id) {
          dispatchStatus = 'sent_via_meta';
          waMessageId = waJson.messages[0].id;
        } else {
          dispatchStatus = 'meta_send_failed';
          sendError = waJson?.error?.message || JSON.stringify(waJson);
        }
      } catch (metaErr: any) {
        dispatchStatus = 'meta_send_failed';
        sendError = metaErr?.message || 'Meta API error';
      }
    } else if (process.env.WHATSAPP_OUTBOUND_WEBHOOK_URL && lead.phone) {
      try {
        await fetch(process.env.WHATSAPP_OUTBOUND_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lead_id: lead.id,
            client_id: lead.client_id,
            phone: lead.phone,
            message: finalMessage,
            template_id: selectedTemplate?.id || null,
            template_params: templateParams || {},
            is_template: !isWithin24Hours,
            sent_by_user_id: user.id,
            timestamp: now.toISOString(),
          }),
        });
        dispatchStatus = 'dispatched_to_webhook';
      } catch {
        dispatchStatus = 'webhook_failed';
      }
    }

    // Log outbound message in osmida_message_log
    try {
      await dbAdmin.from('osmida_message_log').insert({
        client_id: lead.client_id,
        phone: digitsOnly || lead.phone,
        direction: 'out',
        wa_message_id: waMessageId,
        msg_type: 'text',
        body: finalMessage,
        status: dispatchStatus === 'sent_via_meta' ? 'sent' : dispatchStatus === 'simulated' ? 'simulated' : 'failed',
        error: sendError,
      });
    } catch {}

    // 7. Log enterprise audit trail
    await logAuditEvent({
      action: 'human_message_sent',
      entityType: 'lead',
      entityId: lead.id,
      clientId: lead.client_id,
      metadata: {
        is_template: !isWithin24Hours,
        template_id: selectedTemplate?.id || null,
        message_length: finalMessage.length,
        dispatch_status: dispatchStatus,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Message processed and sent successfully',
      isWithin24Hours,
      hoursRemaining: Math.round(hoursRemaining * 10) / 10,
      dispatchStatus,
      entry: newContextEntry,
    });
  } catch (err: any) {
    console.error('Outbound WhatsApp message error:', err);
    return NextResponse.json(
      { error: 'Internal Server Error', details: err?.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
