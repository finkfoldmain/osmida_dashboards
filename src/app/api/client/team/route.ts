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
    .select('client_id, role, property_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!mapping) {
    const { data: fb } = await userClient
      .from('ff_client_users')
      .select('client_id, role, property_id')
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
  const isManager = mapping?.role === 'manager';
  if (!effectiveClientId || (!isOwner && !isManager)) {
    return null;
  }

  return {
    user,
    clientId: effectiveClientId,
    role: isMasterAdmin ? 'admin' : (mapping?.role || 'owner'),
    propertyId: (mapping as { property_id?: string | null } | null)?.property_id || null,
    isOwnerOrAdmin: isOwner,
    userClient,
  };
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

    const { clientId } = auth;
    const dbClient = getSupabaseAdmin(req);

    // Fetch team mappings, properties, and client status
    const [teamRes, agentsRes, propsRes, clientRes] = await Promise.all([
      dbClient
        .from('osmida_client_users')
        .select('user_id, client_id, role, agent_id, property_id, created_at, re_agents(id, name, phone, whatsapp_number, active, receives_leads), re_properties(id, title)')
        .eq('client_id', clientId)
        .order('created_at', { ascending: true }),
      dbClient
        .from('re_agents')
        .select('*')
        .eq('client_id', clientId)
        .order('name', { ascending: true }),
      dbClient
        .from('re_properties')
        .select('id, title, area, bhk_config, status')
        .eq('client_id', clientId)
        .order('title', { ascending: true }),
      dbClient
        .from('osmida_clients')
        .select('id, name, city, ai_bot_active')
        .eq('id', clientId)
        .single(),
    ]);

    // Enrich with auth user names & emails if service role key is configured
    const authUserMap: Record<string, { name?: string; email?: string }> = {};
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'paste_your_service_role_key_here') {
      try {
        const { data: usersPage } = await dbClient.auth.admin.listUsers({ perPage: 200 });
        for (const u of usersPage?.users || []) {
          authUserMap[u.id] = {
            name: u.user_metadata?.full_name || u.user_metadata?.name || undefined,
            email: u.email || undefined,
          };
        }
      } catch {}
    }

    const rawTeam = (teamRes.data || [])
      .filter((m: any) => !['osmida_admin', 'finkfold_admin', 'admin'].includes(m.role))
      .map((m: any) => ({
        ...m,
        id: `${m.user_id}-${m.client_id}`,
        name: m.re_agents?.name || authUserMap[m.user_id]?.name || null,
        email: m.re_agents?.email || authUserMap[m.user_id]?.email || null,
      }));
    const rawAgents = agentsRes.data || [];

    // Combine: ensure all active sales agents in re_agents are visible in the team directory
    const teamWithAgents = [...rawTeam];
    const existingAgentIds = new Set(rawTeam.map((m: any) => m.agent_id).filter(Boolean));

    for (const agent of rawAgents) {
      if (!existingAgentIds.has(agent.id) && agent.active !== false) {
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

    const filteredTeam = auth.isOwnerOrAdmin
      ? teamWithAgents
      : teamWithAgents.filter((m: any) => {
          if (m.role !== 'agent') return false;
          if (auth.propertyId && m.property_id && m.property_id !== auth.propertyId) return false;
          return true;
        });

    return NextResponse.json({
      success: true,
      team: filteredTeam,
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
      whatsappNumber,
      designation,
      city,
      propertyId,
      receivesLeads = true,
    } = body;

    if (!role || !name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Role, Name, and Email are required' }, { status: 400 });
    }

    if (!auth.isOwnerOrAdmin && role !== 'agent') {
      return NextResponse.json({ error: 'Project Managers can only add Sales Agents' }, { status: 403 });
    }

    const scopedPropertyId = !auth.isOwnerOrAdmin && auth.propertyId ? auth.propertyId : (propertyId || null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    let createdAuthUserId: string | null = null;
    const dbClient = getSupabaseAdmin(req);
    const hasServiceRole =
      !!process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY !== 'paste_your_service_role_key_here';

    // 1. Create Auth user if password provided
    if (password && password.length >= 6) {
      if (hasServiceRole) {
        const { data: authData, error: authError } = await dbClient.auth.admin.createUser({
          email: cleanEmail,
          password: password,
          email_confirm: true,
          user_metadata: { full_name: cleanName, role },
        });

        if (authError) {
          return NextResponse.json({ error: `Auth Error: ${authError.message}` }, { status: 400 });
        }
        createdAuthUserId = authData.user.id;
      } else {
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
      const { data: agentData, error: agentErr } = await dbClient
        .from('re_agents')
        .insert({
          client_id: clientId,
          name: cleanName,
          email: cleanEmail,
          agency_name: designation?.trim() || null,
          city: city?.trim() || 'Nellore',
          phone: phone?.trim() || null,
          whatsapp_number: whatsappNumber?.trim() || phone?.trim() || null,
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
      const { error: mapErr } = await dbClient
        .from('osmida_client_users')
        .insert({
          client_id: clientId,
          user_id: createdAuthUserId,
          role,
          agent_id: agentId,
          property_id: role === 'manager' || role === 'agent' ? scopedPropertyId : null,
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
    const dbClient = getSupabaseAdmin(req);
    const body = await req.json();
    const { action, agentId, userId, receivesLeads, active, aiBotActive, name, phone, whatsappNumber, designation, city, propertyId } = body;

    if (action === 'update_agent' && agentId) {
      if (!name?.trim() || !phone?.trim()) {
        return NextResponse.json({ error: 'Name and Calling Phone are required' }, { status: 400 });
      }

      if (!auth.isOwnerOrAdmin && userId) {
        const { data: targetMap } = await dbClient
          .from('osmida_client_users')
          .select('role, property_id')
          .eq('client_id', clientId)
          .eq('user_id', userId)
          .maybeSingle();
        if (!targetMap || targetMap.role !== 'agent') {
          return NextResponse.json({ error: 'Project Managers can only edit Sales Agents' }, { status: 403 });
        }
        if (auth.propertyId && targetMap.property_id && targetMap.property_id !== auth.propertyId) {
          return NextResponse.json({ error: 'Cannot edit an agent assigned to another venture' }, { status: 403 });
        }
      }

      const { error: updErr } = await dbClient
        .from('re_agents')
        .update({
          name: name.trim(),
          phone: phone.trim(),
          whatsapp_number: whatsappNumber?.trim() || phone.trim(),
          agency_name: designation?.trim() || null,
          city: city?.trim() || null,
        })
        .eq('id', agentId)
        .eq('client_id', clientId);

      if (updErr) {
        return NextResponse.json({ error: `Failed to update agent: ${updErr.message}` }, { status: 400 });
      }

      if (userId && auth.isOwnerOrAdmin && propertyId !== undefined) {
        await dbClient
          .from('osmida_client_users')
          .update({ property_id: propertyId || null })
          .eq('client_id', clientId)
          .eq('user_id', userId);
      }

      await logAuditEvent({
        action: 'agent_updated',
        entityType: 'agent',
        entityId: agentId,
        clientId,
        metadata: { name: name.trim(), phone: phone.trim(), whatsapp_number: whatsappNumber?.trim() || phone.trim() },
      });

      return NextResponse.json({ success: true, message: 'Agent details updated' });
    }

    if (action === 'toggle_agent_leads' && agentId) {
      await dbClient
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
      await dbClient
        .from('re_agents')
        .update({ active })
        .eq('id', agentId)
        .eq('client_id', clientId);

      return NextResponse.json({ success: true, message: 'Agent status updated' });
    }

    if (action === 'toggle_ai_bot' && typeof aiBotActive === 'boolean') {
      if (!auth.isOwnerOrAdmin) {
        return NextResponse.json({ error: 'Only Owners or Admins can toggle the company-wide AI Bot' }, { status: 403 });
      }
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

// -----------------------------------------------------------------------------
// DELETE: Remove / Offboard a Sales Agent or Staff Member
// -----------------------------------------------------------------------------
export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedOwner(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Manager or Owner access required' }, { status: 403 });
    }

    const { clientId } = auth;
    const dbClient = getSupabaseAdmin(req);
    const userId = req.nextUrl.searchParams.get('userId') || '';
    const agentId = req.nextUrl.searchParams.get('agentId') || '';

    if (!userId && !agentId) {
      return NextResponse.json({ error: 'userId or agentId is required' }, { status: 400 });
    }

    if (userId && userId === auth.user.id) {
      return NextResponse.json({ error: 'You cannot remove your own account' }, { status: 400 });
    }

    // If caller is a Project Manager, enforce that they can only remove Sales Agents in their venture
    if (!auth.isOwnerOrAdmin) {
      if (userId) {
        const { data: targetMap } = await dbClient
          .from('osmida_client_users')
          .select('role, property_id')
          .eq('client_id', clientId)
          .eq('user_id', userId)
          .maybeSingle();

        if (!targetMap || targetMap.role !== 'agent') {
          return NextResponse.json({ error: 'Project Managers can only remove Sales Agents' }, { status: 403 });
        }
        if (auth.propertyId && targetMap.property_id && targetMap.property_id !== auth.propertyId) {
          return NextResponse.json({ error: 'Cannot remove an agent assigned to another venture' }, { status: 403 });
        }
      }
    }

    // 1. Revoke portal login mapping if userId exists
    if (userId) {
      const { error: delMapErr } = await dbClient
        .from('osmida_client_users')
        .delete()
        .eq('client_id', clientId)
        .eq('user_id', userId);

      if (delMapErr) {
        return NextResponse.json({ error: `Failed to revoke staff login: ${delMapErr.message}` }, { status: 400 });
      }
    }

    // 2. Offboard or delete re_agents record safely (preserve historical leads & site visits)
    let offboardMode: 'deleted' | 'deactivated' | 'revoked_only' = 'revoked_only';
    if (agentId) {
      const [leadsRef, visitsRef] = await Promise.all([
        dbClient.from('re_buyer_leads').select('id', { count: 'exact', head: true }).eq('agent_id', agentId),
        dbClient.from('re_site_visits').select('id', { count: 'exact', head: true }).eq('agent_id', agentId),
      ]);

      const hasHistory = (leadsRef.count || 0) > 0 || (visitsRef.count || 0) > 0;
      if (hasHistory) {
        await dbClient
          .from('re_agents')
          .update({ active: false, receives_leads: false })
          .eq('id', agentId)
          .eq('client_id', clientId);
        offboardMode = 'deactivated';
      } else {
        await dbClient
          .from('re_agents')
          .delete()
          .eq('id', agentId)
          .eq('client_id', clientId);
        offboardMode = 'deleted';
      }
    }

    await logAuditEvent({
      action: 'team_member_removed',
      entityType: 'client',
      entityId: agentId || userId,
      clientId,
      metadata: { removed_user_id: userId || null, removed_agent_id: agentId || null, mode: offboardMode },
    });

    return NextResponse.json({
      success: true,
      mode: offboardMode,
      message:
        offboardMode === 'deactivated'
          ? 'Agent login revoked and deactivated (past leads & visits preserved).'
          : 'Staff member removed successfully.',
    });
  } catch (err: any) {
    console.error('DELETE /api/client/team error:', err);
    return NextResponse.json({ error: 'Internal server error', details: err?.message }, { status: 500 });
  }
}
