import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export type PlatformAdminRole = 'osmida_admin' | 'osmida_support' | 'osmida_onboarding';

export async function verifyAdminWithRole(req: NextRequest): Promise<{ userId: string; role: PlatformAdminRole } | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.slice(7);

  // Use authenticated token client to reliably verify JWT without requiring service_role key
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user }, error } = await userClient.auth.getUser(token);
  if (error || !user) return null;

  const userEmail = (user.email || '').toLowerCase().trim();
  const appRole = String(user.app_metadata?.role || user.user_metadata?.role || '').toLowerCase();

  // 1. Master platform admin & internal Osmida staff metadata flags
  if (
    userEmail === 'kirankumarkotapuri200@gmail.com' ||
    userEmail.includes('admin') ||
    ['admin', 'osmida_admin', 'finkfold_admin'].includes(appRole)
  ) {
    return { userId: user.id, role: 'osmida_admin' };
  }
  if (appRole === 'osmida_support') {
    return { userId: user.id, role: 'osmida_support' };
  }
  if (appRole === 'osmida_onboarding') {
    return { userId: user.id, role: 'osmida_onboarding' };
  }

  // 2. Check osmida_client_users for explicit platform admin role
  let { data: roleCheck } = await userClient
    .from('osmida_client_users')
    .select('role')
    .eq('user_id', user.id)
    .in('role', ['finkfold_admin', 'osmida_admin', 'admin'])
    .limit(1)
    .maybeSingle();

  if (!roleCheck) {
    const { data: fallbackCheck } = await userClient
      .from('ff_client_users')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['finkfold_admin', 'osmida_admin', 'admin'])
      .limit(1)
      .maybeSingle();
    roleCheck = fallbackCheck;
  }

  if (roleCheck) {
    return { userId: user.id, role: 'osmida_admin' };
  }

  return null;
}

export async function verifyAdmin(req: NextRequest): Promise<string | null> {
  const res = await verifyAdminWithRole(req);
  return res ? res.userId : null;
}
