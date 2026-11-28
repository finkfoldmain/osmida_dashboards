import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // 1. Alias /admin to /dashboard/admin
  if (pathname === '/admin' || pathname === '/admin/dashboard') {
    return NextResponse.redirect(new URL('/dashboard/admin', request.url));
  }

  // Helper: Check platform admin via email/JWT metadata or DB role (never 'owner')
  const checkPlatformAdmin = async () => {
    if (!user) return false;
    const userEmail = (user.email || '').toLowerCase().trim();
    const appRole = String(user.app_metadata?.role || user.user_metadata?.role || '').toLowerCase();
    if (
      userEmail === 'kirankumarkotapuri200@gmail.com' ||
      ['finkfold_admin', 'osmida_admin', 'osmida_support', 'osmida_onboarding', 'admin'].includes(appRole)
    ) {
      return true;
    }

    const { data: adminUser } = await supabase
      .from('osmida_client_users')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['finkfold_admin', 'osmida_admin', 'admin'])
      .maybeSingle();

    if (adminUser) return true;

    const { data: fallbackUser } = await supabase
      .from('ff_client_users')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['finkfold_admin', 'osmida_admin', 'admin'])
      .maybeSingle();

    return !!fallbackUser;
  };

  // 2. Admin routes protection (/dashboard/admin/:path*)
  const isAdminRoute = pathname.startsWith('/dashboard/admin');
  if (isAdminRoute) {
    if (!user) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    const isAdminAllowed = await checkPlatformAdmin();
    if (!isAdminAllowed) {
      // User is logged in but does not have admin permissions — redirect to client dashboard
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return response;
  }

  // 3. Client dashboard protection (all /dashboard/* except /dashboard/admin)
  const isClientDashboardRoute = pathname.startsWith('/dashboard');
  if (isClientDashboardRoute) {
    if (!user) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    return response;
  }

  // 4. Redirect logged-in users away from auth pages
  if (user) {
    if (pathname === '/admin/login') {
      const isAdminAllowed = await checkPlatformAdmin();
      if (isAdminAllowed) {
        return NextResponse.redirect(new URL('/dashboard/admin', request.url));
      }
    } else if (pathname === '/login') {
      const isAdminAllowed = await checkPlatformAdmin();
      return NextResponse.redirect(new URL(isAdminAllowed ? '/dashboard/admin' : '/dashboard', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/dashboard/:path*',
    '/login',
  ],
};
