'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Client } from '@/types';
import { logAuditEvent } from '@/lib/audit';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  client: Client | null;
  isAdmin: boolean;
  userRole: 'owner' | 'manager' | 'agent' | 'finkfold_admin' | 'osmida_admin' | string | null;
  agentId: string | null;
  propertyId: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
  // Enterprise Impersonation Mode
  isImpersonating: boolean;
  realClient: Client | null;
  impersonateClient: (targetClient: Client) => Promise<void>;
  stopImpersonating: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  client: null,
  isAdmin: false,
  userRole: null,
  agentId: null,
  propertyId: null,
  loading: true,
  signOut: async () => {},
  isImpersonating: false,
  realClient: null,
  impersonateClient: async () => {},
  stopImpersonating: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [realClient, setRealClient] = useState<Client | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchClient(session.user.id, session.user);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchClient(session.user.id, session.user);
        } else {
          setClient(null);
          setRealClient(null);
          setIsAdmin(false);
          setUserRole(null);
          setAgentId(null);
          setPropertyId(null);
          setIsImpersonating(false);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  async function fetchClient(userId: string, authUser?: any) {
    try {
      const currentUser = authUser || session?.user;
      const userEmail = (currentUser?.email || '').toLowerCase().trim();
      const isMasterAdmin =
        userEmail === 'kirankumarkotapuri200@gmail.com' ||
        userEmail.includes('admin') ||
        currentUser?.app_metadata?.role === 'admin' ||
        currentUser?.user_metadata?.role === 'admin' ||
        currentUser?.app_metadata?.role === 'osmida_admin' ||
        currentUser?.user_metadata?.role === 'osmida_admin';

      if (isMasterAdmin) {
        setIsAdmin(true);
      }

      // Check if active impersonation session exists in sessionStorage
      if (typeof window !== 'undefined') {
        const savedImpersonation = sessionStorage.getItem('osmida_impersonate_client');
        if (savedImpersonation) {
          try {
            const target = JSON.parse(savedImpersonation) as Client;
            if (target && target.id) {
              setClient(target);
              setUserRole('owner');
              setAgentId(null);
              setPropertyId(null);
              setIsImpersonating(true);
              setLoading(false);
              return;
            }
          } catch {
            sessionStorage.removeItem('osmida_impersonate_client');
          }
        }
      }

      // Check mappings in osmida_client_users (with fallback to ff_client_users)
      let mappings: any[] | null = null;
      let mapErr: any = null;

      const res1 = await supabase
        .from('osmida_client_users')
        .select('client_id, role, agent_id, property_id')
        .eq('user_id', userId);

      if (!res1.error && res1.data && res1.data.length > 0) {
        mappings = res1.data;
      } else {
        const res2 = await supabase
          .from('ff_client_users')
          .select('client_id, role, agent_id, property_id')
          .eq('user_id', userId);
        mappings = res2.data;
        mapErr = res2.error;
      }

      if (isMasterAdmin) {
        setIsAdmin(true);
        setUserRole('osmida_admin');

        // Load Finkfold (Admin) or mapping client as default platform client
        let adminClientData: any = null;
        if (mappings && mappings.length > 0 && mappings[0].client_id) {
          const { data } = await supabase
            .from('osmida_clients')
            .select('*')
            .eq('id', mappings[0].client_id)
            .maybeSingle();
          adminClientData = data;
        }

        if (!adminClientData) {
          const { data } = await supabase
            .from('osmida_clients')
            .select('*')
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle();
          adminClientData = data;
        }

        setRealClient(adminClientData || null);
        setClient(adminClientData || null);
        setIsImpersonating(false);
        setLoading(false);
        return;
      }

      if (mappings && mappings.length > 0) {
        // Check if any mapping has explicit platform admin role (NEVER treat 'owner' as platform admin)
        const adminMapping = mappings.find(
          (m) =>
            m.role === 'finkfold_admin' ||
            m.role === 'osmida_admin' ||
            m.role === 'admin'
        );
        const userIsAdmin = !!adminMapping;
        setIsAdmin(userIsAdmin);

        const clientMapping = adminMapping || mappings.find((m) => m.role === 'owner') || mappings[0];
        setUserRole(clientMapping?.role || null);
        setAgentId((clientMapping as any)?.agent_id || null);
        setPropertyId((clientMapping as any)?.property_id || null);

        let clientData: any = null;
        if (clientMapping?.client_id) {
          const cRes1 = await supabase
            .from('osmida_clients')
            .select('*')
            .eq('id', clientMapping.client_id)
            .maybeSingle();

          if (!cRes1.error && cRes1.data) {
            clientData = cRes1.data;
          } else {
            const cRes2 = await supabase
              .from('ff_clients')
              .select('*')
              .eq('id', clientMapping.client_id)
              .maybeSingle();
            clientData = cRes2.data;
          }
        }

        setRealClient(clientData || null);
        setClient(clientData || null);
        setIsImpersonating(false);
      } else {
        setClient(null);
        setRealClient(null);
        setIsAdmin(false);
        setUserRole(null);
        setAgentId(null);
        setPropertyId(null);
        setIsImpersonating(false);
      }
    } catch (err) {
      console.error('Unexpected error in fetchClient:', err);
    } finally {
      setLoading(false);
    }
  }

  // Enterprise Impersonation: View as Builder
  async function impersonateClient(targetClient: Client) {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('osmida_impersonate_client', JSON.stringify(targetClient));
    }

    setClient(targetClient);
    setUserRole('owner');
    setAgentId(null);
    setPropertyId(null);
    setIsImpersonating(true);

    try {
      await logAuditEvent({
        action: 'admin_impersonation_started',
        entityType: 'client',
        entityId: targetClient.id,
        clientId: targetClient.id,
        metadata: { target_client_name: targetClient.name, admin_user_id: user?.id },
      });
    } catch {}
  }

  // Exit Impersonation Mode
  function stopImpersonating() {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('osmida_impersonate_client');
    }

    setClient(realClient);
    setUserRole('osmida_admin');
    setAgentId(null);
    setPropertyId(null);
    setIsImpersonating(false);

    if (client) {
      try {
        logAuditEvent({
          action: 'admin_impersonation_ended',
          entityType: 'client',
          entityId: client.id,
          clientId: client.id,
          metadata: { client_name: client.name, admin_user_id: user?.id },
        });
      } catch {}
    }

    window.location.href = '/dashboard/admin';
  }

  async function signOut() {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('osmida_impersonate_client');
    }
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setClient(null);
    setRealClient(null);
    setIsAdmin(false);
    setUserRole(null);
    setAgentId(null);
    setPropertyId(null);
    setIsImpersonating(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        client,
        isAdmin,
        userRole,
        agentId,
        propertyId,
        loading,
        signOut,
        isImpersonating,
        realClient,
        impersonateClient,
        stopImpersonating,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
