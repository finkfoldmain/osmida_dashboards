import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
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

    // 4. Append to Conversation History
    const newContextEntry = {
      role: 'assistant',
      sender_type: 'human_agent',
      content: finalMessage,
      timestamp: now.toISOString(),
      template_name: selectedTemplate?.id || null,
      meta_window_status: isWithin24Hours ? 'within_24h_session' : 'template_re_engagement',
    };

    // Store in osmida_chat_history
    try {
      await userClient.from('osmida_chat_history').insert({
        session_id: lead.id,
        message: {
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

    // Try storing in re_lead_conversations if table exists
    try {
      const { data: existingConvo } = await userClient
        .from('re_lead_conversations')
        .select('context')
        .eq('lead_id', leadId)
        .maybeSingle();

      const previousContext = Array.isArray(existingConvo?.context) ? existingConvo.context : [];
      const updatedContext = [...previousContext, newContextEntry];

      await userClient.from('re_lead_conversations').upsert({
        lead_id: lead.id,
        client_id: lead.client_id,
        context: updatedContext,
        last_message_at: now.toISOString(),
      });
    } catch (convoErr) {
      console.warn('re_lead_conversations write skipped/failed:', convoErr);
    }

    // 5. Update Lead: Auto-pause AI bot so it doesn't double-reply to human takeover
    await userClient
      .from('re_buyer_leads')
      .update({
        bot_paused: true,
        handoff_reason: 'Sales representative sent manual WhatsApp message',
        handoff_at: now.toISOString(),
        last_contacted_at: now.toISOString(),
      })
      .eq('id', lead.id);

    // 6. Dispatch to Outbound WhatsApp Webhook (Meta API or n8n)
    const outboundWebhook = process.env.WHATSAPP_OUTBOUND_WEBHOOK_URL;
    let dispatchStatus = 'simulated';

    if (outboundWebhook && lead.phone) {
      try {
        await fetch(outboundWebhook, {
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
      } catch (webhookErr) {
        console.error('Failed to trigger WhatsApp outbound webhook:', webhookErr);
        dispatchStatus = 'webhook_failed';
      }
    }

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
