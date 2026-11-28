import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { verifyAdmin, verifyAdminWithRole } from '@/lib/verify-admin';
import { logAuditEvent } from '@/lib/audit';

// DELETE — deactivate or delete a client (Super Admin only)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ clientId: string }> }) {
  const admin = await verifyAdminWithRole(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  if (admin.role !== 'osmida_admin') {
    return NextResponse.json({ error: 'Only Super Admins can deactivate or delete clients' }, { status: 403 });
  }
  const adminUserId = admin.userId;

  const { clientId } = await params;
  const { searchParams } = new URL(req.url);
  const hard = searchParams.get('hard') === 'true';
  const db = getSupabaseAdmin(req);

  try {
    if (hard) {
      // Find users to delete
      let usersRes = await db
        .from('osmida_client_users')
        .select('user_id')
        .eq('client_id', clientId)
        .neq('role', 'finkfold_admin')
        .neq('role', 'osmida_admin');

      if (!usersRes.data || usersRes.data.length === 0) {
        usersRes = await db
          .from('ff_client_users')
          .select('user_id')
          .eq('client_id', clientId)
          .neq('role', 'finkfold_admin')
          .neq('role', 'osmida_admin');
      }

      const users = usersRes.data || [];
      const hasServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'paste_your_service_role_key_here';

      if (hasServiceRole && db.auth?.admin?.deleteUser) {
        for (const u of users) {
          try {
            await db.auth.admin.deleteUser(u.user_id);
          } catch {}
        }
      }

      // Delete related operational data
      await db.from('osmida_client_users').delete().eq('client_id', clientId);
      await db.from('ff_client_users').delete().eq('client_id', clientId);
      await db.from('re_agents').delete().eq('client_id', clientId);
      await db.from('re_properties').delete().eq('client_id', clientId);
      await db.from('re_buyer_leads').delete().eq('client_id', clientId);
      await db.from('re_site_visits').delete().eq('client_id', clientId);
      await db.from('osmida_clients').delete().eq('id', clientId);
      await db.from('ff_clients').delete().eq('id', clientId);

      await logAuditEvent({
        clientId,
        action: 'client_deleted',
        entityType: 'client',
        entityId: clientId,
        metadata: { admin_id: adminUserId, hard: true },
      });

      return NextResponse.json({ success: true, action: 'deleted' });
    } else {
      // Soft delete: toggle active false
      await db.from('osmida_clients').update({ active: false }).eq('id', clientId);
      await db.from('ff_clients').update({ active: false }).eq('id', clientId);

      await logAuditEvent({
        clientId,
        action: 'client_deactivated',
        entityType: 'client',
        entityId: clientId,
        metadata: { admin_id: adminUserId },
      });

      return NextResponse.json({ success: true, action: 'deactivated' });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500 });
  }
}

// PATCH — update client details or reset credentials
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ clientId: string }> }) {
  const admin = await verifyAdminWithRole(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const adminUserId = admin.userId;

  const { clientId } = await params;
  const body = await req.json();
  const db = getSupabaseAdmin(req);

  // Enforce Super Admin only for billing/plan changes
  const touchesBilling =
    body.plan_name !== undefined ||
    body.monthly_fee !== undefined ||
    body.billing_status !== undefined ||
    body.renewal_date !== undefined;

  if (touchesBilling && admin.role !== 'osmida_admin') {
    return NextResponse.json({ error: 'Only Super Admins can modify client billing or plans' }, { status: 403 });
  }

  try {
    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = body.name.trim();
    if (body.city !== undefined) updates.city = body.city?.trim() || null;
    if (body.active !== undefined) updates.active = body.active;
    if (body.whatsapp_phone_number_id !== undefined) updates.whatsapp_phone_number_id = body.whatsapp_phone_number_id.trim();
    if (body.ai_bot_active !== undefined) updates.ai_bot_active = body.ai_bot_active;
    if (body.escalation_phone !== undefined) updates.escalation_phone = body.escalation_phone?.trim() || null;
    if (body.plan_name !== undefined) updates.plan_name = body.plan_name;
    if (body.monthly_fee !== undefined) updates.monthly_fee = Number(body.monthly_fee) || 0;
    if (body.billing_status !== undefined) {
      updates.billing_status = body.billing_status;
      if (body.billing_status === 'suspended') {
        updates.active = false;
      }
    }
    if (body.renewal_date !== undefined) updates.renewal_date = body.renewal_date || null;

    if (Object.keys(updates).length > 0) {
      const { error: err1 } = await db.from('osmida_clients').update(updates).eq('id', clientId);
      if (err1) {
        await db.from('ff_clients').update(updates).eq('id', clientId);
      }
    }

    // Rotate secrets in osmida_client_secrets (write-only vault)
    const secretUpdates: Record<string, unknown> = { client_id: clientId };
    let hasSecretChanges = false;
    if (typeof body.waba_access_token === 'string' && body.waba_access_token.trim()) {
      secretUpdates.waba_access_token = body.waba_access_token.trim();
      hasSecretChanges = true;
    }
    if (typeof body.openai_api_key === 'string' && body.openai_api_key.trim()) {
      secretUpdates.openai_api_key = body.openai_api_key.trim();
      hasSecretChanges = true;
    }
    if (hasSecretChanges) {
      const { error: secErr } = await db
        .from('osmida_client_secrets')
        .upsert(secretUpdates, { onConflict: 'client_id' });
      if (secErr) {
        throw new Error(`Failed to save client secrets: ${secErr.message}`);
      }
    }

    // Reset password if provided (for specific targetUserId or fallback to first non-admin user)
    if (body.newPassword) {
      let targetUserId: string | null = typeof body.targetUserId === 'string' && body.targetUserId.trim() ? body.targetUserId.trim() : null;

      if (!targetUserId) {
        let userRes = await db
          .from('osmida_client_users')
          .select('user_id')
          .eq('client_id', clientId)
          .neq('role', 'finkfold_admin')
          .neq('role', 'osmida_admin')
          .limit(1)
          .maybeSingle();

        if (!userRes.data) {
          userRes = await db
            .from('ff_client_users')
            .select('user_id')
            .eq('client_id', clientId)
            .neq('role', 'finkfold_admin')
            .neq('role', 'osmida_admin')
            .limit(1)
            .maybeSingle();
        }
        targetUserId = userRes?.data?.user_id || null;
      }

      if (targetUserId) {
        const hasServiceRole = !!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'paste_your_service_role_key_here';

        if (hasServiceRole && db.auth?.admin?.updateUserById) {
          const { error } = await db.auth.admin.updateUserById(targetUserId, {
            password: body.newPassword,
          });
          if (error) throw new Error(`Password reset failed: ${error.message}`);
        } else {
          // If no service_role key, notify admin clearly
          return NextResponse.json({
            error: 'Direct backend password reset requires SUPABASE_SERVICE_ROLE_KEY in .env.local. The client can also use "Forgot Password?" on the login page.',
          }, { status: 400 });
        }
      }
    }

    await logAuditEvent({
      clientId,
      action: 'client_updated',
      entityType: 'client',
      entityId: clientId,
      metadata: { admin_id: adminUserId, updates: Object.keys(updates) },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500 });
  }
}

// POST — live connection diagnostics (Test WhatsApp Graph API)
export async function POST(req: NextRequest, { params }: { params: Promise<{ clientId: string }> }) {
  const adminUserId = await verifyAdmin(req);
  if (!adminUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const { clientId } = await params;
  const db = getSupabaseAdmin(req);

  try {
    const body = await req.json();
    if (body.action !== 'test_whatsapp') {
      return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
    }

    const [{ data: clientRow }, { data: secretRow }] = await Promise.all([
      db.from('osmida_clients').select('whatsapp_phone_number_id, graph_api_version, waba_access_token').eq('id', clientId).maybeSingle(),
      db.from('osmida_client_secrets').select('waba_access_token').eq('client_id', clientId).maybeSingle(),
    ]);

    const phoneId = clientRow?.whatsapp_phone_number_id;
    const token = secretRow?.waba_access_token || clientRow?.waba_access_token;
    const version = clientRow?.graph_api_version || 'v21.0';

    if (!phoneId || !token) {
      return NextResponse.json(
        { connected: false, error: !phoneId ? 'Missing WhatsApp Phone Number ID' : 'Missing WABA Access Token in vault' },
        { status: 400 }
      );
    }

    const metaRes = await fetch(
      `https://graph.facebook.com/${version}/${phoneId}?fields=display_phone_number,verified_name,quality_rating`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(12000) }
    );
    const metaJson = await metaRes.json();

    if (!metaRes.ok) {
      return NextResponse.json(
        { connected: false, error: metaJson?.error?.message || `Meta Graph API error (${metaRes.status})` },
        { status: 400 }
      );
    }

    return NextResponse.json({
      connected: true,
      display_phone_number: metaJson.display_phone_number || null,
      verified_name: metaJson.verified_name || null,
      quality_rating: metaJson.quality_rating || null,
    });
  } catch (err) {
    return NextResponse.json(
      { connected: false, error: err instanceof Error ? err.message : 'Network error testing WhatsApp' },
      { status: 500 }
    );
  }
}
