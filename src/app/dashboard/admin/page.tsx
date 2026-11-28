'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  ShieldCheck,
  Building2,
  UserPlus,
  Plus,
  Trash2,
  Loader2,
  Check,
  AlertCircle,
  Copy,
  Users,
  Flame,
  CalendarCheck,
  BarChart3,
  Eye,
} from 'lucide-react';
import MetricCard from '@/components/MetricCard';
import { formatDate } from '@/lib/format';
import Link from 'next/link';

interface AgentInput { name: string }
interface PropertyInput { title: string; area: string; bhk_config: string }

interface ClientRow {
  id: string;
  name: string;
  city: string | null;
  active: boolean;
  ai_bot_active?: boolean;
  plan_name?: string;
  monthly_fee?: number;
  billing_status?: string;
  renewal_date?: string | null;
  has_waba_token?: boolean;
  msgs_30d?: number;
  created_at: string;
  total_leads: number;
  hot_leads: number;
  total_visits: number;
  users: number;
}

interface Totals {
  total_clients: number;
  active_clients: number;
  total_leads: number;
  total_hot_leads: number;
  total_visits: number;
  total_users: number;
  total_mrr?: number;
  overdue_clients?: number;
  msgs_30d?: number;
  open_alerts?: number;
}

interface SystemAlert {
  id: string;
  source: string;
  severity: string;
  client_name: string;
  event: string;
  detail: string;
  created_at: string;
}

export default function AdminPage() {
  const router = useRouter();
  const { isAdmin, session, user, impersonateClient, isImpersonating, stopImpersonating } = useAuth();
  const [tab, setTab] = useState<'overview' | 'onboard' | 'alerts' | 'audit' | 'team'>('overview');

  // Internal Osmida Team state
  const [osmidaStaff, setOsmidaStaff] = useState<any[]>([]);
  const [currentAdminRole, setCurrentAdminRole] = useState<string>('osmida_admin');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'osmida_admin' | 'osmida_support' | 'osmida_onboarding'>('osmida_support');
  const [staffMsg, setStaffMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingStaff, setSavingStaff] = useState(false);

  // Overview state
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [clientSearch, setClientSearch] = useState('');
  const [clientStatusFilter, setClientStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Clear any leftover impersonation state when on master admin panel
  useEffect(() => {
    if (isImpersonating) {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('osmida_impersonate_client');
      }
    }
  }, [isImpersonating]);

  // Onboard form state
  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('');
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState('');
  const [wabaAccessToken, setWabaAccessToken] = useState('');
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [escalationPhone, setEscalationPhone] = useState('');
  const [planName, setPlanName] = useState('growth');
  const [monthlyFee, setMonthlyFee] = useState('');
  const [billingStatus, setBillingStatus] = useState('active');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPassword, setClientPassword] = useState('');
  const [userRole, setUserRole] = useState('owner');
  const [agents, setAgents] = useState<AgentInput[]>([]);
  const [properties, setProperties] = useState<PropertyInput[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    type: 'success' | 'error';
    message: string;
    details?: Record<string, unknown>;
  } | null>(null);

  // Recent leads state
  const [recentLeads, setRecentLeads] = useState<{
    id: string; name: string | null; phone: string | null; lead_score: string | null;
    source: string | null; stage: string | null; created_at: string; client_name: string;
    property_type_interest: string | null;
  }[]>([]);

  const fetchOverview = useCallback(async () => {
    if (!session?.access_token) return;
    setOverviewLoading(true);
    try {
      const [overviewRes, leadsRes, teamRes] = await Promise.all([
        fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${session.access_token}` } }),
        fetch('/api/admin/recent-leads', { headers: { Authorization: `Bearer ${session.access_token}` } }),
        fetch('/api/admin/team', { headers: { Authorization: `Bearer ${session.access_token}` } }),
      ]);
      const overviewData = await overviewRes.json();
      const leadsData = await leadsRes.json();
      const teamData = await teamRes.json();
      if (overviewData.clients) setClients(overviewData.clients);
      if (overviewData.totals) setTotals(overviewData.totals);
      if (overviewData.alerts) setAlerts(overviewData.alerts);
      if (overviewData.auditLogs) setAuditLogs(overviewData.auditLogs);
      if (leadsData.leads) setRecentLeads(leadsData.leads);
      if (teamData.staff) setOsmidaStaff(teamData.staff);
      if (teamData.current_role) setCurrentAdminRole(teamData.current_role);
    } catch {}
    setOverviewLoading(false);
  }, [session?.access_token]);

  useEffect(() => {
    if (isAdmin) fetchOverview();
  }, [isAdmin, fetchOverview]);

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <ShieldCheck className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-primary font-medium">Admin Access Required</p>
          <p className="text-sm text-text-muted mt-1">This page is only accessible to Osmida AI platform administrators.</p>
        </div>
      </div>
    );
  }

  function addAgent() { setAgents([...agents, { name: '' }]); }
  function removeAgent(i: number) { setAgents(agents.filter((_, idx) => idx !== i)); }
  function updateAgent(i: number, name: string) { setAgents(agents.map((a, idx) => idx === i ? { name } : a)); }
  function addProperty() { setProperties([...properties, { title: '', area: '', bhk_config: '' }]); }
  function removeProperty(i: number) { setProperties(properties.filter((_, idx) => idx !== i)); }
  function updateProperty(i: number, field: keyof PropertyInput, value: string) {
    setProperties(properties.map((p, idx) => idx === i ? { ...p, [field]: value } : p));
  }

  function generatePassword() {
    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$';
    let pw = '';
    for (let i = 0; i < 12; i++) pw += chars.charAt(Math.floor(Math.random() * chars.length));
    setClientPassword(pw);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/create-client', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          companyName, city, whatsappPhoneNumberId, wabaAccessToken, openaiApiKey, escalationPhone,
          planName, monthlyFee: monthlyFee ? Number(monthlyFee) : 0, billingStatus,
          clientEmail, clientPassword, userRole,
          agents: agents.filter((a) => a.name.trim()),
          properties: properties.filter((p) => p.title.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ type: 'error', message: data.error || 'Failed to create client' });
      } else {
        setResult({ type: 'success', message: `Client "${companyName}" created successfully!`, details: data });
        setCompanyName(''); setCity(''); setWhatsappPhoneNumberId('');
        setWabaAccessToken(''); setOpenaiApiKey(''); setEscalationPhone('');
        setClientEmail(''); setClientPassword(''); setUserRole('owner');
        setAgents([]); setProperties([]);
        fetchOverview(); // Refresh the overview
      }
    } catch {
      setResult({ type: 'error', message: 'Network error — check your connection' });
    }
    setSubmitting(false);
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-saffron" />
            Admin Panel
          </h1>
          <p className="text-sm text-text-muted">Manage all clients from one place</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-secondary p-1 rounded-lg w-fit">
        <button
          onClick={() => setTab('overview')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            tab === 'overview' ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <BarChart3 className="w-4 h-4 inline mr-1.5 -mt-0.5" />
          Overview
        </button>
        <button
          onClick={() => setTab('onboard')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            tab === 'onboard' ? 'bg-saffron text-white' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <UserPlus className="w-4 h-4 inline mr-1.5 -mt-0.5" />
          Onboard Client
        </button>
        <button
          onClick={() => setTab('alerts')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
            tab === 'alerts' ? 'bg-hot text-white' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <AlertCircle className="w-4 h-4" />
          <span>System Alerts</span>
          {alerts.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-black/25">
              {alerts.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('audit')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            tab === 'audit' ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Admin Audit Log
        </button>
        <button
          onClick={() => setTab('team')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            tab === 'team' ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Osmida Team ({osmidaStaff.length})
        </button>
      </div>

      {/* ======================== OVERVIEW TAB ======================== */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {overviewLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <div key={i} className="bg-card border border-border rounded-xl h-28 animate-pulse" />)}
            </div>
          ) : (
            <>
              {/* Totals */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <MetricCard label="Total Clients" value={totals?.total_clients ?? 0} icon={Building2} iconColor="text-accent" />
                <MetricCard label="Monthly MRR" value={`₹${(totals?.total_mrr ?? 0).toLocaleString('en-IN')}`} icon={BarChart3} iconColor="text-success" />
                <MetricCard label="Total Leads" value={totals?.total_leads ?? 0} icon={Users} iconColor="text-accent" />
                <MetricCard label="Hot Leads" value={totals?.total_hot_leads ?? 0} icon={Flame} iconColor="text-hot" />
                <MetricCard label="Site Visits" value={totals?.total_visits ?? 0} icon={CalendarCheck} iconColor="text-purple-400" />
              </div>

              {/* Clients table */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-text-primary">All Clients</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Search company or city..."
                      className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                    />
                    <select
                      value={clientStatusFilter}
                      onChange={(e) => setClientStatusFilter(e.target.value as any)}
                      className="bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Company</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden sm:table-cell">City</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Leads</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Hot</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Visits</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Msgs (30d)</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden lg:table-cell">WABA / Bot</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden xl:table-cell">Plan &amp; Billing</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Status</th>
                        <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {clients.filter((c) => {
                        if (clientStatusFilter === 'active' && !c.active) return false;
                        if (clientStatusFilter === 'inactive' && c.active) return false;
                        if (clientSearch.trim()) {
                          const q = clientSearch.toLowerCase();
                          if (!c.name.toLowerCase().includes(q) && !(c.city || '').toLowerCase().includes(q)) return false;
                        }
                        return true;
                      }).length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-text-muted">
                            <Building2 className="w-8 h-8 mx-auto mb-2 opacity-30 text-accent" />
                            <p className="font-medium text-text-secondary">No clients match this filter</p>
                          </td>
                        </tr>
                      ) : (
                        clients.filter((c) => {
                          if (clientStatusFilter === 'active' && !c.active) return false;
                          if (clientStatusFilter === 'inactive' && c.active) return false;
                          if (clientSearch.trim()) {
                            const q = clientSearch.toLowerCase();
                            if (!c.name.toLowerCase().includes(q) && !(c.city || '').toLowerCase().includes(q)) return false;
                          }
                          return true;
                        }).map((c) => (
                        <tr key={c.id} className="hover:bg-secondary/50 transition-colors">
                          <td className="px-4 py-3 font-medium text-text-primary">
                            <Link href={`/dashboard/admin/client/${c.id}`} className="hover:text-accent transition-colors font-bold">{c.name}</Link>
                          </td>
                          <td className="px-4 py-3 text-text-secondary hidden sm:table-cell">{c.city || '—'}</td>
                          <td className="px-4 py-3 text-center text-text-primary font-semibold">{c.total_leads}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={c.hot_leads > 0 ? 'text-hot font-semibold' : 'text-text-muted'}>{c.hot_leads}</span>
                          </td>
                          <td className="px-4 py-3 text-center text-text-secondary hidden md:table-cell">{c.total_visits}</td>
                          <td className="px-4 py-3 text-center text-text-secondary hidden md:table-cell">{c.msgs_30d ?? 0}</td>
                          <td className="px-4 py-3 text-center hidden lg:table-cell">
                            <div className="flex items-center justify-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${c.has_waba_token ? 'bg-success/15 text-success' : 'bg-warm/15 text-warm'}`}>
                                {c.has_waba_token ? 'Token OK' : 'No Token'}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${c.ai_bot_active !== false ? 'bg-accent/15 text-accent' : 'bg-cold/15 text-cold'}`}>
                                {c.ai_bot_active !== false ? 'AI Live' : 'AI Paused'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center hidden xl:table-cell">
                            <div className="text-xs font-semibold text-text-primary">
                              ₹{(c.monthly_fee ?? 0).toLocaleString('en-IN')}/mo
                            </div>
                            <span className={`text-[10px] uppercase font-bold ${
                              c.billing_status === 'overdue' ? 'text-hot' : c.billing_status === 'trial' ? 'text-warm' : 'text-success'
                            }`}>
                              {c.plan_name || 'growth'} • {c.billing_status || 'active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              c.active ? 'bg-success/15 text-success' : 'bg-cold/15 text-cold'
                            }`}>
                              {c.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={async () => {
                                  await impersonateClient({
                                    id: c.id,
                                    name: c.name,
                                    city: c.city,
                                    active: c.active,
                                    created_at: c.created_at,
                                  });
                                  router.push('/dashboard');
                                }}
                                title="Login and view dashboard as this client"
                                className="text-xs text-white bg-accent hover:bg-accent/90 font-bold transition-all flex items-center gap-1.5 px-3 py-1.5 rounded-lg shadow-sm cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Impersonate</span>
                              </button>
                              <Link
                                href={`/dashboard/admin/client/${c.id}`}
                                className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs font-semibold text-text-primary hover:border-accent hover:text-accent transition-colors whitespace-nowrap"
                              >
                                Manage →
                              </Link>
                            </div>
                          </td>
                        </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Leads Feed */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-text-primary">Recent Leads (All Clients)</h3>
                  <span className="text-xs text-text-muted">Last 50</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Lead</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Client</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden sm:table-cell">Score</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Source</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Stage</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden lg:table-cell">Type</th>
                        <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">When</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentLeads.length === 0 ? (
                        <tr><td colSpan={7} className="px-4 py-8 text-center text-text-muted">No leads yet</td></tr>
                      ) : recentLeads.map((l) => (
                        <tr key={l.id} className="hover:bg-secondary/50 transition-colors">
                          <td className="px-4 py-3 text-text-primary font-medium">{l.name || 'Unknown'}</td>
                          <td className="px-4 py-3">
                            <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full">{l.client_name}</span>
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            {l.lead_score && (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                                l.lead_score === 'hot' ? 'bg-hot/15 text-hot border-hot/30' :
                                l.lead_score === 'warm' ? 'bg-warm/15 text-warm border-warm/30' :
                                'bg-cold/15 text-cold border-cold/30'
                              }`}>{l.lead_score}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-text-secondary text-xs capitalize hidden md:table-cell">{l.source?.replace(/_/g, ' ') || '—'}</td>
                          <td className="px-4 py-3 hidden md:table-cell">
                            {l.stage && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-accent/10 text-accent capitalize">
                                {l.stage.replace(/_/g, ' ')}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-text-secondary text-xs hidden lg:table-cell">{l.property_type_interest || '—'}</td>
                          <td className="px-4 py-3 text-text-muted text-xs whitespace-nowrap">{formatDate(l.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ======================== SYSTEM ALERTS TAB ======================== */}
      {tab === 'alerts' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Platform System Alerts & Failed Deliveries</h3>
              <p className="text-xs text-text-muted">Live errors from WhatsApp Cloud API & n8n audit logs across all builders</p>
            </div>
            <button
              type="button"
              onClick={fetchOverview}
              className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Refresh
            </button>
          </div>
          {alerts.length === 0 ? (
            <div className="py-12 text-center text-text-muted">
              <Check className="w-8 h-8 mx-auto mb-2 text-success opacity-70" />
              <p className="text-sm font-medium text-text-primary">All Systems Healthy</p>
              <p className="text-xs mt-1">No failed WhatsApp messages or n8n workflow errors recorded.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {alerts.map((a) => (
                <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-secondary/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${a.severity === 'error' ? 'bg-hot/15 text-hot' : 'bg-warm/15 text-warm'}`}>
                        {a.severity}
                      </span>
                      <span className="text-xs font-bold text-text-primary">{a.client_name}</span>
                      <span className="text-xs text-accent font-mono">{a.event}</span>
                    </div>
                    <p className="text-xs text-text-muted break-all">{a.detail}</p>
                  </div>
                  <span className="text-[11px] text-text-muted whitespace-nowrap">{formatDate(a.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================== ADMIN AUDIT LOG TAB ======================== */}
      {tab === 'audit' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Platform Activity &amp; Admin Audit Log</h3>
              <p className="text-xs text-text-muted">Recent admin actions, team changes, and system events (last 40)</p>
            </div>
            <button
              type="button"
              onClick={fetchOverview}
              className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Refresh
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-text-muted text-xs">No audit events recorded yet.</div>
          ) : (
            <div className="divide-y divide-border">
              {auditLogs.map((log: any) => (
                <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-secondary/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-accent/15 text-accent">
                        {log.event}
                      </span>
                      <span className="text-xs text-text-secondary font-mono">{log.workflow_name || 'dashboard'}</span>
                      {log.status && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${log.status === 'error' ? 'bg-hot/15 text-hot' : 'bg-secondary text-text-muted'}`}>
                          {log.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted break-all font-mono">
                      {typeof log.payload === 'string' ? log.payload : JSON.stringify(log.payload || {}).slice(0, 220)}
                    </p>
                  </div>
                  <span className="text-[11px] text-text-muted whitespace-nowrap">{formatDate(log.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================== OSMIDA INTERNAL TEAM TAB ======================== */}
      {tab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-text-primary">Internal Osmida AI Company Team</h3>
              <p className="text-xs text-text-muted">Manage internal Super Admins, Support Engineers, and Onboarding Specialists</p>
            </div>
            <div className="divide-y divide-border">
              {osmidaStaff.map((s) => (
                <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-text-primary">{s.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        s.role === 'osmida_admin'
                          ? 'bg-saffron/15 text-saffron'
                          : s.role === 'osmida_support'
                          ? 'bg-accent/15 text-accent'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}>
                        {s.role.replace('osmida_', '')}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">{s.email}</p>
                  </div>
                  {currentAdminRole === 'osmida_admin' && s.id !== user?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Remove internal Osmida staff "${s.email}"?`)) return;
                        const res = await fetch(`/api/admin/team?userId=${s.id}`, {
                          method: 'DELETE',
                          headers: { Authorization: `Bearer ${session?.access_token}` },
                        });
                        if (res.ok) fetchOverview();
                      }}
                      className="p-1.5 rounded-lg text-text-muted hover:text-hot hover:bg-hot/10 cursor-pointer"
                      title="Remove internal staff"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {currentAdminRole === 'osmida_admin' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingStaff(true);
                setStaffMsg(null);
                try {
                  const res = await fetch('/api/admin/team', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
                    body: JSON.stringify({ name: staffName, email: staffEmail, password: staffPassword, role: staffRole }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setStaffMsg({ type: 'error', text: data.error || 'Failed to add staff' });
                  } else {
                    setStaffMsg({ type: 'success', text: `Added ${staffEmail}` });
                    setStaffName(''); setStaffEmail(''); setStaffPassword('');
                    fetchOverview();
                  }
                } catch {
                  setStaffMsg({ type: 'error', text: 'Network error' });
                }
                setSavingStaff(false);
              }}
              className="bg-card border border-border rounded-xl p-5 space-y-3 h-fit"
            >
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-accent" />
                Add Osmida Staff
              </h3>
              <div>
                <label className="block text-xs text-text-muted mb-1">Role</label>
                <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as any)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary">
                  <option value="osmida_support">Support Engineer</option>
                  <option value="osmida_onboarding">Onboarding Specialist</option>
                  <option value="osmida_admin">Super Admin (Founder)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Full Name *</label>
                <input type="text" required value={staffName} onChange={(e) => setStaffName(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Email *</label>
                <input type="email" required value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Password * (min 6 chars)</label>
                <input type="password" required minLength={6} value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary" />
              </div>
              {staffMsg && (
                <p className={`text-xs ${staffMsg.type === 'success' ? 'text-success' : 'text-hot'}`}>{staffMsg.text}</p>
              )}
              <button type="submit" disabled={savingStaff}
                className="w-full bg-accent hover:bg-accent/90 text-white py-2 rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer">
                {savingStaff ? 'Creating...' : 'Create Osmida Staff'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* ======================== ONBOARD TAB ======================== */}
      {tab === 'onboard' && (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
          {/* Company Info */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4">
              <Building2 className="w-4 h-4 text-accent" />
              Company Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-text-muted mb-1">Company Name <span className="text-hot">*</span></label>
                <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required placeholder="e.g. Prestige Group"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">City</label>
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bangalore"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-text-muted mb-1">WhatsApp Phone Number ID <span className="text-hot">*</span></label>
                <input type="text" value={whatsappPhoneNumberId} onChange={(e) => setWhatsappPhoneNumberId(e.target.value)} required
                  placeholder="From Meta Business — e.g. 1234567890"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
                <p className="text-[10px] text-text-muted mt-1">Found in Meta Business Suite → WhatsApp → API Setup → Phone Number ID</p>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">WABA Access Token (Optional Vault)</label>
                <input type="password" value={wabaAccessToken} onChange={(e) => setWabaAccessToken(e.target.value)}
                  placeholder="EAAG... (stored in osmida_client_secrets)"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Escalation / Owner Alert Phone</label>
                <input type="tel" value={escalationPhone} onChange={(e) => setEscalationPhone(e.target.value)}
                  placeholder="e.g. 919876543210"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-text-muted mb-1">Client OpenAI API Key (Optional)</label>
                <input type="password" value={openaiApiKey} onChange={(e) => setOpenaiApiKey(e.target.value)}
                  placeholder="sk-... (optional per-client key)"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
              </div>
              <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                <div>
                  <label className="block text-xs text-text-muted mb-1">Plan Tier</label>
                  <select value={planName} onChange={(e) => setPlanName(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary">
                    <option value="starter">Starter</option>
                    <option value="growth">Growth</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Monthly Fee (₹)</label>
                  <input type="number" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} placeholder="15000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Billing Status</label>
                  <select value={billingStatus} onChange={(e) => setBillingStatus(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary">
                    <option value="trial">Trial</option>
                    <option value="active">Paid / Active</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Login Credentials */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4">
              <UserPlus className="w-4 h-4 text-accent" />
              Client Login Credentials
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-text-muted mb-1">Email <span className="text-hot">*</span></label>
                <input type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} required placeholder="client@company.com"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Password <span className="text-hot">*</span></label>
                <div className="flex gap-2">
                  <input type="text" value={clientPassword} onChange={(e) => setClientPassword(e.target.value)} required minLength={6}
                    placeholder="Min 6 characters"
                    className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
                  <button type="button" onClick={generatePassword}
                    className="px-3 py-2 bg-accent/10 text-accent rounded-lg text-xs font-medium hover:bg-accent/20 transition-colors whitespace-nowrap">Generate</button>
                  {clientPassword && (
                    <button type="button" onClick={() => navigator.clipboard.writeText(clientPassword)}
                      className="px-2 py-2 bg-card border border-border rounded-lg text-text-muted hover:text-text-primary transition-colors" title="Copy password">
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-text-muted mt-1">Share this password securely with the client. They can change it in Settings.</p>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Role</label>
                <select value={userRole} onChange={(e) => setUserRole(e.target.value)}
                  className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent">
                  <option value="owner">Owner</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
            </div>
          </div>

          {/* Agents */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-text-primary">Sales Agents <span className="text-text-muted font-normal">(optional)</span></h3>
              <button type="button" onClick={addAgent} className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors">
                <Plus className="w-3.5 h-3.5" /> Add Agent
              </button>
            </div>
            {agents.length === 0 ? (
              <p className="text-xs text-text-muted">No agents added. You can add them later.</p>
            ) : (
              <div className="space-y-2">
                {agents.map((agent, i) => (
                  <div key={i} className="flex gap-2">
                    <input type="text" value={agent.name} onChange={(e) => updateAgent(i, e.target.value)} placeholder={`Agent ${i + 1} name`}
                      className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
                    <button type="button" onClick={() => removeAgent(i)} className="p-2 text-text-muted hover:text-hot transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Properties */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-text-primary">Properties <span className="text-text-muted font-normal">(optional)</span></h3>
              <button type="button" onClick={addProperty} className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors">
                <Plus className="w-3.5 h-3.5" /> Add Property
              </button>
            </div>
            {properties.length === 0 ? (
              <p className="text-xs text-text-muted">No properties added. You can add them later.</p>
            ) : (
              <div className="space-y-3">
                {properties.map((prop, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input type="text" value={prop.title} onChange={(e) => updateProperty(i, 'title', e.target.value)} placeholder="Project name"
                        className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
                      <input type="text" value={prop.area} onChange={(e) => updateProperty(i, 'area', e.target.value)} placeholder="Area / location"
                        className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
                      <input type="text" value={prop.bhk_config} onChange={(e) => updateProperty(i, 'bhk_config', e.target.value)} placeholder="BHK config"
                        className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent" />
                    </div>
                    <button type="button" onClick={() => removeProperty(i)} className="p-2 text-text-muted hover:text-hot transition-colors mt-0.5">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Result */}
          {result && (
            <div className={`flex items-start gap-3 text-sm px-4 py-3 rounded-xl border ${
              result.type === 'success' ? 'bg-success/10 text-success border-success/20' : 'bg-hot/10 text-hot border-hot/20'
            }`}>
              {result.type === 'success' ? <Check className="w-5 h-5 shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />}
              <div>
                <p className="font-medium">{result.message}</p>
                {result.details && (
                  <div className="mt-2 text-xs space-y-1 opacity-80">
                    <p>Client ID: {String(result.details.client_id)}</p>
                    <p>User ID: {String(result.details.user_id)}</p>
                    <p>Email: {String(result.details.email)}</p>
                    <p>Agents: {String(result.details.agents_created)} · Properties: {String(result.details.properties_created)}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Submit */}
          <button type="submit" disabled={submitting}
            className="w-full bg-saffron hover:bg-saffron/90 text-white py-3 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            {submitting ? 'Creating Client...' : 'Create Client & Login'}
          </button>
        </form>
      )}
    </div>
  );
}
