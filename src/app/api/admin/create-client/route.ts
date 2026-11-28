import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { verifyAdmin } from '@/lib/verify-admin';
import { logAuditEvent } from '@/lib/audit';

export async function POST(req: NextRequest) {
  // 1. Verify admin
  const adminUserId = await verifyAdmin(req);
  if (!adminUserId) {
    return NextResponse.json({ error: 'Unauthorized — admin access required' }, { status: 403 });
  }

  const db = getSupabaseAdmin(req);

  // 2. Parse request body
  const body = await req.json();
  const {
    companyName,
    city,
    clientEmail,
    clientPassword,
    whatsappPhoneNumberId,
    wabaAccessToken,
    openaiApiKey,
    escalationPhone,
    planName = 'growth',
    monthlyFee = 0,
    billingStatus = 'active',
    renewalDate,
    userRole = 'owner',
    agents = [],     // [{ name: string }]
    properties = [], // [{ title: string, area?: string, bhk_config?: string }]
  } = body;

  if (!companyName?.trim() || !clientEmail?.trim() || !clientPassword || !whatsappPhoneNumberId?.trim()) {
    return NextResponse.json(
      { error: 'Company name, WhatsApp Phone Number ID, email, and password are required' },
      { status: 400 }
    );
  }

  if (clientPassword.length < 6) {
    return NextResponse.json(
      { error: 'Password must be at least 6 characters' },
      { status: 400 }
    );
  }

  try {
    // 3. Create the client company row in osmida_clients (with fallback)
    const clientPayload = {
      name: companyName.trim(),
      city: city?.trim() || null,
      whatsapp_phone_number_id: whatsappPhoneNumberId.trim(),
      escalation_phone: escalationPhone?.trim() || null,
      plan_name: planName || 'growth',
      monthly_fee: Number(monthlyFee) || 0,
      billing_status: billingStatus || 'active',
      renewal_date: renewalDate || null,
      active: billingStatus !== 'suspended',
      ai_bot_active: true,
    };

    let clientRes = await db
      .from('osmida_clients')
      .insert(clientPayload)
      .select('id')
      .single();

    if (clientRes.error || !clientRes.data) {
      clientRes = await db
        .from('ff_clients')
        .insert(clientPayload)
        .select('id')
        .single();
    }

    if (clientRes.error || !clientRes.data) {
      throw new Error(`Failed to create client: ${clientRes.error?.message || 'Database error'}`);
    }

    const clientId = clientRes.data.id;

    // 3b. Store WABA / OpenAI secrets in osmida_client_secrets if provided
    if (wabaAccessToken?.trim() || openaiApiKey?.trim()) {
      await db.from('osmida_client_secrets').upsert(
        {
          client_id: clientId,
          ...(wabaAccessToken?.trim() ? { waba_access_token: wabaAccessToken.trim() } : {}),
          ...(openaiApiKey?.trim() ? { openai_api_key: openaiApiKey.trim() } : {}),
        },
        { onConflict: 'client_id' }
      );
    }

    // 4. Create auth user
    // Note: Creating auth users directly on backend requires service_role key
    const hasServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'paste_your_service_role_key_here';
    
    let userId: string | null = null;

    if (hasServiceRole && db.auth?.admin?.createUser) {
      const { data: authData, error: authError } = await db.auth.admin.createUser({
        email: clientEmail.trim(),
        password: clientPassword,
        email_confirm: true,
      });

      if (authError) {
        // Rollback client row
        await db.from('osmida_clients').delete().eq('id', clientId);
        await db.from('ff_clients').delete().eq('id', clientId);
        throw new Error(`Failed to create auth user: ${authError.message}`);
      }
      userId = authData.user.id;
    } else {
      // Fallback: Check if user already exists with this email in auth
      // If no service_role key is configured, inform admin
      await db.from('osmida_clients').delete().eq('id', clientId);
      await db.from('ff_clients').delete().eq('id', clientId);
      return NextResponse.json({
        error: 'Creating builder login accounts directly requires SUPABASE_SERVICE_ROLE_KEY in .env.local. Add your Supabase service_role secret key to enable instant one-click builder onboarding.',
      }, { status: 400 });
    }

    // 5. Map user to client in osmida_client_users (with fallback)
    const mapPayload = {
      user_id: userId,
      client_id: clientId,
      role: userRole,
    };

    const { error: mapError1 } = await db
      .from('osmida_client_users')
      .insert(mapPayload);

    if (mapError1) {
      await db.from('ff_client_users').insert(mapPayload);
    }

    // 6. Add agents (if any)
    if (agents.length > 0) {
      const agentRows = agents
        .filter((a: { name: string }) => a.name?.trim())
        .map((a: { name: string }) => ({
          name: a.name.trim(),
          client_id: clientId,
          active: true,
          receives_leads: true,
        }));

      if (agentRows.length > 0) {
        await db.from('re_agents').insert(agentRows);
      }
    }

    // 7. Add properties (if any)
    if (properties.length > 0) {
      const propRows = properties
        .filter((p: { title: string }) => p.title?.trim())
        .map((p: { title: string; area?: string; bhk_config?: string }) => ({
          title: p.title.trim(),
          area: p.area?.trim() || null,
          bhk_config: p.bhk_config?.trim() || null,
          client_id: clientId,
          status: 'available',
        }));

      if (propRows.length > 0) {
        await db.from('re_properties').insert(propRows);
      }
    }

    await logAuditEvent({
      clientId,
      action: 'client_onboarded',
      entityType: 'client',
      entityId: clientId,
      metadata: { company_name: companyName, client_email: clientEmail, admin_id: adminUserId },
    });

    return NextResponse.json({
      success: true,
      client_id: clientId,
      user_id: userId,
      email: clientEmail.trim(),
      agents_created: agents.length,
      properties_created: properties.length,
    });
  } catch (err: any) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
