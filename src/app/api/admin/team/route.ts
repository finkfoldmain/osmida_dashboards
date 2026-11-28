import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { verifyAdminWithRole } from '@/lib/verify-admin';
import { logAuditEvent } from '@/lib/audit';

const PLATFORM_ROLES = ['osmida_admin', 'osmida_support', 'osmida_onboarding', 'finkfold_admin', 'admin'];

export async function GET(req: NextRequest) {
  const admin = await verifyAdminWithRole(req);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = getSupabaseAdmin(req);
  try {
    const { data, error } = await db.auth.admin.listUsers({ perPage: 200 });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const staff = (data?.users || [])
      .filter((u) => {
        const email = (u.email || '').toLowerCase();
        const role = String(u.app_metadata?.role || u.user_metadata?.role || '').toLowerCase();
        return email === 'kirankumarkotapuri200@gmail.com' || PLATFORM_ROLES.includes(role);
      })
      .map((u) => {
        const role =
          u.email?.toLowerCase() === 'kirankumarkotapuri200@gmail.com'
            ? 'osmida_admin'
            : String(u.app_metadata?.role || u.user_metadata?.role || 'osmida_admin');
        return {
          id: u.id,
          email: u.email || '',
          name: u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split('@')[0] || 'Osmida Staff',
          role,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at || null,
        };
      });

    return NextResponse.json({ staff, current_role: admin.role });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load Osmida team' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminWithRole(req);
  if (!admin || admin.role !== 'osmida_admin') {
    return NextResponse.json({ error: 'Only Super Admins can add internal Osmida staff' }, { status: 403 });
  }

  const { name, email, password, role } = await req.json();
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    return NextResponse.json({ error: 'Name, email, and password (min 6 chars) are required' }, { status: 400 });
  }

  const allowedRole = ['osmida_admin', 'osmida_support', 'osmida_onboarding'].includes(role)
    ? role
    : 'osmida_support';

  const db = getSupabaseAdmin(req);
  try {
    const { data, error } = await db.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      app_metadata: { role: allowedRole },
      user_metadata: { full_name: name.trim(), role: allowedRole },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAuditEvent({
      action: 'osmida_staff_added',
      entityType: 'platform',
      entityId: data.user.id,
      clientId: null,
      metadata: { added_by: admin.userId, email: email.trim().toLowerCase(), role: allowedRole },
    });

    return NextResponse.json({ success: true, id: data.user.id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create staff' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await verifyAdminWithRole(req);
  if (!admin || admin.role !== 'osmida_admin') {
    return NextResponse.json({ error: 'Only Super Admins can remove internal Osmida staff' }, { status: 403 });
  }

  const userId = req.nextUrl.searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }
  if (userId === admin.userId) {
    return NextResponse.json({ error: 'Cannot delete your own Super Admin account' }, { status: 400 });
  }

  const db = getSupabaseAdmin(req);
  try {
    const { error } = await db.auth.admin.deleteUser(userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAuditEvent({
      action: 'osmida_staff_removed',
      entityType: 'platform',
      entityId: userId,
      clientId: null,
      metadata: { removed_by: admin.userId },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to remove staff' }, { status: 500 });
  }
}
