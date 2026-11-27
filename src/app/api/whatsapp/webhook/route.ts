import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { logAuditEvent } from '@/lib/audit';

const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'osmida_ai_webhook_secret_2026';

// -----------------------------------------------------------------------------
// 1. GET: META WEBHOOK VERIFICATION HANDSHAKE
// -----------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('[WhatsApp Webhook] Handshake verified successfully.');
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  console.warn('[WhatsApp Webhook] Handshake failed: Invalid verify token or mode.');
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

// -----------------------------------------------------------------------------
// 2. POST: PROCESS INCOMING WHATSAPP MESSAGES & DELIVERY STATUSES
// -----------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.object !== 'whatsapp_business_account') {
      return NextResponse.json({ status: 'ignored' }, { status: 200 });
    }

    const entries = body.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        if (change.field !== 'messages') continue;

        const value = change.value;
        const metadata = value.metadata;
        const phoneNumberId = metadata?.phone_number_id;

        // 1. Identify Client by WhatsApp Phone Number ID
        let client: any = null;
        if (phoneNumberId) {
          const { data: c1 } = await supabaseAdmin
            .from('osmida_clients')
            .select('id, name, ai_bot_active, escalation_phone, quiet_hours_start, quiet_hours_end')
            .eq('whatsapp_phone_number_id', phoneNumberId)
            .maybeSingle();

          if (c1) {
            client = c1;
          } else {
            const { data: c2 } = await supabaseAdmin
              .from('ff_clients')
              .select('id, name, ai_bot_active, escalation_phone, quiet_hours_start, quiet_hours_end')
              .eq('whatsapp_phone_number_id', phoneNumberId)
              .maybeSingle();
            client = c2;
          }
        }

        // 2. Process Messages
        const messages = value.messages || [];
        const contacts = value.contacts || [];

        for (const msg of messages) {
          const senderRaw = msg.from; // e.g. "919848012345"
          const senderPhone = senderRaw.startsWith('+') ? senderRaw : `+${senderRaw}`;
          const contactName = contacts.find((c: any) => c.wa_id === senderRaw)?.profile?.name || 'WhatsApp Buyer';

          // Extract text content based on message type
          let messageText = '';
          if (msg.type === 'text') {
            messageText = msg.text?.body || '';
          } else if (msg.type === 'interactive') {
            messageText = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '[Interactive Response]';
          } else if (msg.type === 'button') {
            messageText = msg.button?.text || '[Button Click]';
          } else if (msg.type === 'location') {
            messageText = `[Shared Location: ${msg.location?.latitude}, ${msg.location?.longitude}]`;
          } else {
            messageText = `[${msg.type?.toUpperCase()} Attachment]`;
          }

          if (!messageText.trim()) continue;

          // 3. Find or Create Buyer Lead for this Client
          let lead: any = null;
          if (client) {
            const { data: existingLead } = await supabaseAdmin
              .from('re_buyer_leads')
              .select('id, name, phone, lead_score, stage, bot_paused, opted_out, agent_id')
              .eq('client_id', client.id)
              .eq('phone', senderPhone)
              .maybeSingle();

            if (existingLead) {
              lead = existingLead;
              await supabaseAdmin
                .from('re_buyer_leads')
                .update({ last_inbound_at: new Date().toISOString() })
                .eq('id', lead.id);
            } else {
              // Create new lead automatically from inbound WhatsApp message
              const { data: newLead, error: leadErr } = await supabaseAdmin
                .from('re_buyer_leads')
                .insert({
                  client_id: client.id,
                  name: contactName,
                  phone: senderPhone,
                  source: 'whatsapp',
                  stage: 'inquiry',
                  lead_score: 'warm',
                  last_inbound_at: new Date().toISOString(),
                })
                .select('id, name, phone, lead_score, stage, bot_paused, opted_out, agent_id')
                .single();

              if (!leadErr && newLead) {
                lead = newLead;
                await logAuditEvent({
                  clientId: client.id,
                  action: 'whatsapp_lead_auto_created',
                  entityType: 'lead',
                  entityId: lead.id,
                  metadata: { phone: senderPhone, name: contactName },
                });
              }
            }
          }

          // 4. Save Inbound Message to Chat History
          if (lead && client) {
            const createdAtIso = new Date(parseInt(msg.timestamp) * 1000).toISOString();
            
            // Try standard osmida_chat_history schema: session_id + message jsonb
            const { error: chatErr1 } = await supabaseAdmin
              .from('osmida_chat_history')
              .insert({
                session_id: lead.id,
                message: {
                  role: 'user',
                  content: messageText,
                  sender_type: 'buyer',
                },
                created_at: createdAtIso,
              });

            // If osmida_chat_history expects flat columns or fails, try flat columns
            if (chatErr1) {
              const flatPayload = {
                client_id: client.id,
                lead_id: lead.id,
                role: 'user',
                content: messageText,
                created_at: createdAtIso,
              };
              await supabaseAdmin.from('osmida_chat_history').insert(flatPayload);
              await supabaseAdmin.from('ff_chat_history').insert(flatPayload);
            }

            // 5. Trigger AI Engine / n8n Automation if Bot is Active
            const isBotAllowed =
              client.ai_bot_active !== false &&
              !lead.bot_paused &&
              !lead.opted_out;

            if (isBotAllowed) {
              const n8nWebhookUrl = process.env.N8N_WHATSAPP_WEBHOOK_URL;
              if (n8nWebhookUrl) {
                fetch(n8nWebhookUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    clientId: client.id,
                    clientName: client.name,
                    leadId: lead.id,
                    leadPhone: senderPhone,
                    leadName: lead.name,
                    message: messageText,
                    timestamp: new Date().toISOString(),
                  }),
                }).catch((err) => console.error('[Webhook] Error dispatching to n8n:', err));
              }
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, status: 'processed' }, { status: 200 });
  } catch (err: any) {
    console.error('[WhatsApp Webhook] Fatal error:', err);
    return NextResponse.json({ error: err.message || 'Webhook processing failed' }, { status: 500 });
  }
}
