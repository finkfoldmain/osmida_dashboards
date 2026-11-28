'use client';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, AlertCircle, ArrowLeft, Lock } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import OsmidaBrand from '@/components/OsmidaBrand';

export default function AdminLoginPage() {
  const { user, isAdmin, loading, signOut } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      router.replace('/dashboard/admin');
    }
  }, [user, isAdmin, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-saffron animate-spin" />
      </div>
    );
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError || !data?.user) {
        setError(authError?.message || 'Invalid credentials');
        setSubmitting(false);
        return;
      }

      const PLATFORM_ADMIN_ROLES = [
        'finkfold_admin',
        'osmida_admin',
        'admin',
        'osmida_support',
        'osmida_onboarding',
      ];
      const userEmail = (data.user.email || '').toLowerCase().trim();
      const metaRole = String(
        data.user.app_metadata?.role || data.user.user_metadata?.role || ''
      ).toLowerCase();

      let hasAdminRole =
        userEmail === 'kirankumarkotapuri200@gmail.com' ||
        PLATFORM_ADMIN_ROLES.includes(metaRole);

      if (!hasAdminRole) {
        // Fallback: check osmida_client_users / ff_client_users table
        let { data: mappings, error: roleError } = await supabase
          .from('osmida_client_users')
          .select('role')
          .eq('user_id', data.user.id);

        if (roleError || !mappings || mappings.length === 0) {
          const fallbackRes = await supabase
            .from('ff_client_users')
            .select('role')
            .eq('user_id', data.user.id);
          if (!fallbackRes.error && fallbackRes.data) {
            mappings = fallbackRes.data;
            roleError = null;
          }
        }

        if (roleError) {
          setError('Failed to verify user permissions.');
          await supabase.auth.signOut();
          setSubmitting(false);
          return;
        }

        hasAdminRole = Boolean(
          mappings?.some((m) =>
            PLATFORM_ADMIN_ROLES.includes(String(m.role || '').toLowerCase())
          )
        );
      }

      if (!hasAdminRole) {
        // Immediately kick out non-admin users
        await supabase.auth.signOut();
        setError('Access Denied: Your account does not have administrative privileges.');
        setSubmitting(false);
        return;
      }

      // Success — redirect to admin dashboard
      router.replace('/dashboard/admin');
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center px-4 py-8 sm:py-4">
      <div className="w-full max-w-sm sm:max-w-md">
        {/* Header / Brand */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="flex items-center justify-center gap-3.5 mb-3">
            <Image
              src="/logo.png"
              alt="Osmida Ai"
              width={56}
              height={56}
              className="h-14 w-14 rounded-2xl object-cover shadow-xl border border-saffron/40"
              priority
            />
            <OsmidaBrand size="xl" showSubtitle subtitleText="Admin Portal" />
          </div>
          <p className="text-xs sm:text-sm text-text-muted mt-2">
            Restricted access for internal platform administrators
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-card border border-border/80 rounded-xl p-5 sm:p-6 md:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-saffron/60 via-saffron to-saffron/60" />

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs sm:text-sm mb-4">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Admin Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-saffron transition-colors"
                placeholder="admin@finkfold.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full bg-secondary border border-border rounded-lg px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-saffron transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-saffron hover:bg-saffron/90 text-primary font-semibold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating Admin...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Sign In as Administrator
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-border/60 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Client Portal Login
            </Link>
          </div>
        </div>

        <p className="text-center text-xs text-text-muted/60 mt-4">
          All administrative sessions are logged and audited.
        </p>
      </div>
    </div>
  );
}
