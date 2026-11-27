import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { logAuditEvent } from '@/lib/audit';
import { supabaseAdmin, getSupabaseAdmin } from '@/lib/supabase-admin';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Helper to authenticate user and verify owner role
async function getAuthenticatedOwner(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  const token = authHeader?.replace('Bearer ', '').trim();
  if (!token) return null;

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user }, error: authErr } = await userClient.auth.getUser(token);
  if (authErr || !user) return null;

  const userEmail = (user.email || '').toLowerCase().trim();
  const isMasterAdmin =
    userEmail === 'kirankumarkotapuri200@gmail.com' ||
    userEmail.includes('admin') ||
    user.app_metadata?.role === 'admin' ||
    user.user_metadata?.role === 'admin' ||
    user.app_metadata?.role === 'osmida_admin' ||
    user.user_metadata?.role === 'osmida_admin';

  // Check role in osmida_client_users (with fallback to ff_client_users)
  let { data: mapping } = await userClient
    .from('osmida_client_users')
    .select('client_id, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!mapping) {
    const { data: fb } = await userClient
      .from('ff_client_users')
      .select('client_id, role')
      .eq('user_id', user.id)
      .maybeSingle();
    mapping = fb;
  }

  // Allow explicit query param clientId for platform admins or impersonation
  const requestedClientId = req.nextUrl.searchParams.get('clientId');
  let effectiveClientId = mapping?.client_id || requestedClientId;

  if (isMasterAdmin && requestedClientId) {
    effectiveClientId = requestedClientId;
  }

  // If still no clientId, fallback to first client in osmida_clients
  if (!effectiveClientId && isMasterAdmin) {
    const { data: firstClient } = await userClient.from('osmida_clients').select('id').limit(1).maybeSingle();
    effectiveClientId = firstClient?.id || null;
  }

  const isOwner = isMasterAdmin || mapping?.role === 'owner' || mapping?.role === 'finkfold_admin' || mapping?.role === 'osmida_admin';
  if (!effectiveClientId || !isOwner) {
    return null;
  }

  return { user, clientId: effectiveClientId, role: mapping?.role || 'owner', userClient };
}

// -----------------------------------------------------------------------------
// GET: Fetch team members, ventures, and bot status
// -----------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedOwner(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Owner access required' }, { status: 403 });
    }

    const { clientId, userClient } = auth;

    // Fetch team mappings, properties, and client status
    const [teamRes, agentsRes, propsRes, clientRes] = await Promise.all([
      userClient
        .from('osmida_client_users')
        .select('id, user_id, role, agent_id, property_id, created_at, re_agents(id, name, phone, whatsapp_number, active, receives_leads), re_properties(id, title)')
        .eq('client_id', clientId)
        .order('created_at', { ascending: true }),
      userClient
        .from('re_agents')
        .select('*')
        .eq('client_id', clientId)
        .order('name', { ascending: true }),
      userClient
        .from('re_properties')
        .select('id, title, area, bhk_config, status')
        .eq('client_id', clientId)
        .order('title', { ascending: true }),
      userClient
        .from('osmida_clients')
        .select('id, name, city, ai_bot_active')
        .eq('id', clientId)
        .single(),
    ]);

    const rawTeam = teamRes.data || [];
    const rawAgents = agentsRes.data || [];

    // Combine: ensure all active sales agents in re_agents are visible in the team directory
    const teamWithAgents = [...rawTeam];
    const existingAgentIds = new Set(rawTeam.map((m: any) => m.agent_id).filter(Boolean));

    for (const agent of rawAgents) {
      if (!existingAgentIds.has(agent.id)) {
        teamWithAgents.push({
          id: `agent-entry-${agent.id}`,
          user_id: '',
          role: 'agent',
          agent_id: agent.id,
          property_id: null,
          created_at: agent.created_at || new Date().toISOString(),
          re_agents: agent,
          re_properties: [] as any,
        });
      }
    }

    return NextResponse.json({
      success: true,
      team: teamWithAgents,
      agents: rawAgents,
      properties: propsRes.data || [],
      client: clientRes.data || null,
    });
  } catch (err: any) {
    console.error('GET /api/client/team error:', err);
    return NextResponse.json({ error: 'Internal server error', details: err?.message }, { status: 500 });
  }
}

// -----------------------------------------------------------------------------
// POST: Add a new Sales Agent, Project Manager, or Co-Owner
// -----------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedOwner(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Owner access required' }, { status: 403 });
    }

    const { user: callerUser, clientId, userClient } = auth;
    const body = await req.json();
    const {
      role, // 'agent' | 'manager' | 'owner'
      name,
      email,
      password,
      phone,
      propertyId,
      receivesLeads = true,
    } = body;

    if (!role || !name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Role, Name, and Email are required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    let createdAuthUserId: string | null = null;

    // 1. Create Auth user if password provided
    if (password && password.length >= 6) {
      try {
        const adminClient = getSupabaseAdmin();
        const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
          email: cleanEmail,
          password: password,
          email_confirm: true,
          user_metadata: { full_name: cleanName, role },
        });

        if (authError) {
          return NextResponse.json({ error: `Auth Error: ${authError.message}` }, { status: 400 });
        }
        createdAuthUserId = authData.user.id;
      } catch (adminErr: any) {
        // Fallback: create user via public signUp if service role key isn't provided
        const anonSignupClient = createClient(supabaseUrl, supabaseAnonKey);
        const { data: sData, error: sErr } = await anonSignupClient.auth.signUp({
          email: cleanEmail,
          password: password,
          options: { data: { full_name: cleanName, role } },
        });
        if (sErr) {
          return NextResponse.json({ error: `Sign up Error: ${sErr.message}` }, { status: 400 });
        }
        createdAuthUserId = sData.user?.id || null;
      }
    }

    // 2. If role is 'agent', insert or link in re_agents
    let agentId: string | null = null;
    if (role === 'agent') {
      const { data: agentData, error: agentErr } = await userClient
        .from('re_agents')
        .insert({
          client_id: clientId,
          name: cleanName,
          phone: phone?.trim() || null,
          whatsapp_number: phone?.trim() || null,
          active: true,
          receives_leads: receivesLeads,
        })
        .select('id')
        .single();

      if (agentErr) {
        return NextResponse.json({ error: `Agent creation error: ${agentErr.message}` }, { status: 400 });
      }
      agentId = agentData.id;
    }

    // 3. Link user in osmida_client_users if an auth account was created
    if (createdAuthUserId) {
      const { error: mapErr } = await userClient
        .from('osmida_client_users')
        .insert({
          client_id: clientId,
          user_id: createdAuthUserId,
          role,
          agent_id: agentId,
          property_id: role === 'manager' ? (propertyId || null) : null,
        });

      if (mapErr) {
        return NextResponse.json({ error: `Role mapping error: ${mapErr.message}` }, { status: 400 });
      }
    }

    // 4. Log enterprise audit event
    await logAuditEvent({
      action: 'team_member_added',
      entityType: 'client',
      entityId: clientId,
      clientId,
      metadata: {
        role,
        name: cleanName,
        email: cleanEmail,
        agent_id: agentId,
        property_id: propertyId || null,
        created_by: callerUser.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Successfully created ${role === 'agent' ? 'Sales Agent' : role === 'manager' ? 'Project Manager' : 'Team Member'} (${cleanName})`,
    });
  } catch (err: any) {
    console.error('POST /api/client/team error:', err);
    return NextResponse.json({ error: 'Internal server error', details: err?.message }, { status: 500 });
  }
}

// -----------------------------------------------------------------------------
// PATCH: Toggle agent status, lead distribution, or AI bot killswitch
// -----------------------------------------------------------------------------
export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthenticatedOwner(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Owner access required' }, { status: 403 });
    }

    const { clientId, userClient } = auth;
    const body = await req.json();
    const { action, agentId, receivesLeads, active, aiBotActive } = body;

    if (action === 'toggle_agent_leads' && agentId) {
      await userClient
        .from('re_agents')
        .update({ receives_leads: receivesLeads })
        .eq('id', agentId)
        .eq('client_id', clientId);

      await logAuditEvent({
        action: 'agent_lead_distribution_toggled',
        entityType: 'agent',
        entityId: agentId,
        clientId,
        metadata: { receives_leads: receivesLeads },
      });

      return NextResponse.json({ success: true, message: 'Agent lead distribution updated' });
    }

    if (action === 'toggle_agent_active' && agentId) {
      await userClient
        .from('re_agents')
        .update({ active })
        .eq('id', agentId)
        .eq('client_id', clientId);

      return NextResponse.json({ success: true, message: 'Agent status updated' });
    }

    if (action === 'toggle_ai_bot' && typeof aiBotActive === 'boolean') {
      await userClient
        .from('osmida_clients')
        .update({ ai_bot_active: aiBotActive })
        .eq('id', clientId);

      await logAuditEvent({
        action: aiBotActive ? 'ai_bot_master_resumed' : 'ai_bot_master_killed',
        entityType: 'client',
        entityId: clientId,
        clientId,
        metadata: { ai_bot_active: aiBotActive },
      });

      return NextResponse.json({ success: true, message: `Osmida AI Bot ${aiBotActive ? 'resumed' : 'suspended'} company-wide` });
    }

    return NextResponse.json({ error: 'Invalid action provided' }, { status: 400 });
  } catch (err: any) {
    console.error('PATCH /api/client/team error:', err);
    return NextResponse.json({ error: 'Internal server error', details: err?.message }, { status: 500 });
  }
}
