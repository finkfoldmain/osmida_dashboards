import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

interface CoachResult {
  buyer_intent: string;
  key_gap: string;
  closing_tips: string[];
  suggested_reply: string;
  source: 'openai' | 'smart_playbook';
}

function buildSmartPlaybookFallback(
  lead: Record<string, any>,
  visits: Record<string, any>[],
  transcriptText: string
): CoachResult {
  const name = lead.name || 'sir/madam';
  const areas = Array.isArray(lead.preferred_areas) && lead.preferred_areas.length
    ? lead.preferred_areas.join(', ')
    : 'your preferred area';
  const hasVisit = visits.length > 0;
  const latestVisit = visits[0];
  const hasBudget = !!(lead.budget_min || lead.budget_max);
  const lowerChat = transcriptText.toLowerCase();

  let buyerIntent = `Looking for ${lead.property_type_interest || 'a property'} in ${areas}`;
  if (hasVisit) {
    buyerIntent += ` (site visit ${latestVisit.status})`;
  }

  let keyGap = 'Confirm exact budget range and decision timeline';
  if (!hasBudget) {
    keyGap = 'Budget range is not yet confirmed — qualify their comfortable investment range.';
  } else if (!hasVisit) {
    keyGap = 'Site visit is not yet booked — lock in a specific weekend or morning slot.';
  } else if (latestVisit?.status === 'no_show') {
    keyGap = 'Customer missed their scheduled visit — re-engage warmly and offer a convenient reschedule.';
  }

  const tips: string[] = [
    hasVisit && latestVisit?.status === 'no_show'
      ? 'Call within 30 minutes without sounding pushy: ask if they got held up and offer 2 specific slots (e.g., 11 AM or 4 PM).'
      : 'Highlight CRDA/RERA approval, road width, and spot registration readiness to build immediate trust.',
    !hasBudget
      ? 'Anchor value with starting price per sq. yd / unit and ask what plot size or budget feels comfortable for their family.'
      : 'Match their stated budget to a specific available unit/plot and share 1–2 scarcity points (corner plots or fast-moving facing).',
    lowerChat.includes('location')
      ? 'They already checked the location pin — offer a quick 15-minute guided walkthrough with exact Google Maps landmark directions.'
      : 'Send the exact Google Maps pin and offer to meet them at the site entrance so they feel personally assisted.',
  ];

  const suggestedReply =
    hasVisit && latestVisit?.status === 'no_show'
      ? `Namaskaram ${name}, we missed seeing you at the site today. Would tomorrow at 11:00 AM or 4:00 PM work better for a quick 15-minute walkthrough?`
      : `Namaskaram ${name}, thank you for your interest in ${areas}. I can share the available corner/east-facing options and arrange a quick site visit at your convenience—would tomorrow at 11:00 AM work?`;

  return {
    buyer_intent: buyerIntent,
    key_gap: keyGap,
    closing_tips: tips,
    suggested_reply: suggestedReply,
    source: 'smart_playbook',
  };
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '').trim();
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser(token);
    if (authErr || !user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const { leadId } = await req.json();
    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    const dbAdmin = getSupabaseAdmin(req);

    // 1. Load lead
    const { data: lead, error: leadErr } = await dbAdmin
      .from('re_buyer_leads')
      .select('*')
      .eq('id', leadId)
      .maybeSingle();

    if (leadErr || !lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    // 2. Verify caller belongs to this client (or is platform admin)
    const userEmail = (user.email || '').toLowerCase().trim();
    const isMasterAdmin =
      userEmail === 'kirankumarkotapuri200@gmail.com' ||
      userEmail.includes('admin') ||
      user.app_metadata?.role === 'admin' ||
      user.app_metadata?.role === 'osmida_admin';

    if (!isMasterAdmin) {
      const { data: mapping } = await dbAdmin
        .from('osmida_client_users')
        .select('client_id, role, agent_id')
        .eq('user_id', user.id)
        .eq('client_id', lead.client_id)
        .maybeSingle();

      if (!mapping) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (mapping.role === 'agent' && mapping.agent_id && lead.agent_id !== mapping.agent_id) {
        return NextResponse.json({ error: 'Forbidden: Lead not assigned to you' }, { status: 403 });
      }
    }

    // 3. Load visits, properties, and chat history
    const digits = String(lead.phone || '').replace(/\D/g, '');
    const sessionKeys = [lead.id];
    if (lead.client_id && digits) {
      sessionKeys.push(`${lead.client_id}:${digits}`);
    }

    const [visitsRes, propsRes, chatRes, secretRes, clientRes] = await Promise.all([
      dbAdmin
        .from('re_site_visits')
        .select('scheduled_at, status, notes, re_properties(title)')
        .eq('lead_id', lead.id)
        .order('scheduled_at', { ascending: false })
        .limit(5),
      dbAdmin
        .from('re_properties')
        .select('title, area, property_type, bhk_config, price_min, price_max, price_unit, approval_type')
        .eq('client_id', lead.client_id)
        .eq('status', 'available')
        .limit(5),
      dbAdmin
        .from('osmida_chat_history')
        .select('message, created_at')
        .in('session_id', sessionKeys)
        .order('created_at', { ascending: true })
        .limit(30),
      dbAdmin
        .from('osmida_client_secrets')
        .select('openai_api_key')
        .eq('client_id', lead.client_id)
        .maybeSingle(),
      dbAdmin
        .from('osmida_clients')
        .select('name, openai_api_key')
        .eq('id', lead.client_id)
        .maybeSingle(),
    ]);

    const visits = visitsRes.data || [];
    const properties = propsRes.data || [];
    const transcriptLines = (chatRes.data || []).map((row: any) => {
      const msg = typeof row.message === 'string' ? (() => { try { return JSON.parse(row.message); } catch { return { content: row.message }; } })() : (row.message || {});
      const role = msg?.type === 'human' || msg?.role === 'user' ? 'Buyer' : 'Bot/Agent';
      let text = msg?.content ?? msg?.data?.content ?? msg?.text ?? '';
      if (typeof text === 'string' && text.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(text);
          if (parsed?.reply) text = parsed.reply;
        } catch {}
      }
      return `${role}: ${String(text).trim()}`;
    }).filter((l: string) => l.length > 8);

    const transcriptText = transcriptLines.slice(-20).join('\n');
    const openAiKey =
      process.env.OPENAI_API_KEY ||
      secretRes.data?.openai_api_key ||
      clientRes.data?.openai_api_key;

    if (!openAiKey) {
      return NextResponse.json({
        success: true,
        ...buildSmartPlaybookFallback(lead, visits, transcriptText),
      });
    }

    const prompt = `You are a senior Indian real estate sales director coaching a sales agent at ${clientRes.data?.name || 'our company'}.
Analyze the buyer profile, site visits, available inventory, and WhatsApp chat transcript below, then return ONLY valid JSON with:
{
  "buyer_intent": "1 concise sentence summarizing what the buyer wants and how serious they are",
  "key_gap": "1 concise sentence on the main missing info or objection blocking closure",
  "closing_tips": ["tip 1 (max 22 words)", "tip 2 (max 22 words)", "tip 3 (max 22 words)"],
  "suggested_reply": "1 warm, natural WhatsApp message (max 2 sentences, no markdown) the agent can send right now to move toward booking or closing"
}

Lead Profile:
- Name: ${lead.name || 'Unknown'}
- Stage: ${lead.stage || 'new'}
- Score: ${lead.lead_score || 'unknown'}
- Property Type: ${lead.property_type_interest || 'unspecified'}
- Preferred Areas: ${(lead.preferred_areas || []).join(', ') || 'unspecified'}
- Budget: ${lead.budget_min || 0} to ${lead.budget_max || 0}

Site Visits:
${visits.length ? visits.map((v: any) => `- ${v.status} at ${v.scheduled_at} (${v.re_properties?.title || 'Project'}): ${v.notes || ''}`).join('\n') : '- None'}

Available Inventory:
${properties.map((p: any) => `- ${p.title} (${p.area || ''}, ${p.property_type || ''}, ${p.approval_type || ''}, price ${p.price_min || ''}-${p.price_max || ''} ${p.price_unit || ''})`).join('\n') || '- None'}

Recent WhatsApp Chat:
${transcriptText || 'No transcript yet.'}`;

    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Return strict JSON only.' },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!aiRes.ok) {
      return NextResponse.json({
        success: true,
        ...buildSmartPlaybookFallback(lead, visits, transcriptText),
      });
    }

    const aiJson = await aiRes.json();
    const rawContent = aiJson?.choices?.[0]?.message?.content;
    const parsed = rawContent ? JSON.parse(rawContent) : null;

    if (!parsed || !Array.isArray(parsed.closing_tips) || !parsed.suggested_reply) {
      return NextResponse.json({
        success: true,
        ...buildSmartPlaybookFallback(lead, visits, transcriptText),
      });
    }

    return NextResponse.json({
      success: true,
      buyer_intent: String(parsed.buyer_intent || ''),
      key_gap: String(parsed.key_gap || ''),
      closing_tips: parsed.closing_tips.slice(0, 3).map((t: unknown) => String(t)),
      suggested_reply: String(parsed.suggested_reply || ''),
      source: 'openai',
    });
  } catch (err: any) {
    console.error('POST /api/ai/lead-coach error:', err);
    return NextResponse.json({ error: 'Could not analyze lead', details: err?.message }, { status: 500 });
  }
}
