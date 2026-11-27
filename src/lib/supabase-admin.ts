import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Server-only admin client
// Uses service_role key if available, otherwise falls back to authenticated request token or anon key
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

let cachedServiceRoleClient: SupabaseClient | null = null;
let cachedAnonClient: SupabaseClient | null = null;

export const getSupabaseAdmin = (tokenOrReq?: any): SupabaseClient => {
  const hasServiceRole = serviceRoleKey && serviceRoleKey !== 'paste_your_service_role_key_here';
  
  // 1. If service_role key is present, use it with full superuser bypass
  if (hasServiceRole) {
    if (!cachedServiceRoleClient) {
      cachedServiceRoleClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    }
    return cachedServiceRoleClient;
  }

  // 2. Extract Bearer token if passed as NextRequest or string
  let token: string | null = null;
  if (typeof tokenOrReq === 'string') {
    token = tokenOrReq.startsWith('Bearer ') ? tokenOrReq.slice(7) : tokenOrReq;
  } else if (tokenOrReq && typeof tokenOrReq.headers?.get === 'function') {
    const authHeader = tokenOrReq.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }
  }

  // 3. If authenticated token is present, use it so queries carry the user's role and policies
  if (token) {
    return createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  // 4. Default fallback to anonymous client
  if (!cachedAnonClient) {
    cachedAnonClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return cachedAnonClient;
};

export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const admin = getSupabaseAdmin();
    const val = (admin as any)[prop];
    return typeof val === 'function' ? val.bind(admin) : val;
  },
});
