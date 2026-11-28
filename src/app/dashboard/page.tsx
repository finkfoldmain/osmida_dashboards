'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { formatBudgetRange, formatDateTime, formatDate, timeAgo } from '@/lib/format';
import Badge from '@/components/Badge';
import Link from 'next/link';
import {
  Bot,
  PauseCircle,
  PlayCircle,
  Users,
  Flame,
  CalendarCheck,
  Zap,
  Phone,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Building2,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import type { Lead, SiteVisit } from '@/types';
import { logAuditEvent } from '@/lib/audit';

export default function DashboardExecutivePage() {
  const router = useRouter();
  const { client, userRole, agentId, propertyId, user, isAdmin, isImpersonating } = useAuth();

  useEffect(() => {
    if (isAdmin && !isImpersonating) {
      router.replace('/dashboard/admin');
    }
  }, [isAdmin, isImpersonating, router]);

  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [aiPaused, setAiPaused] = useState<boolean>(false);
  const [pausingBot, setPausingBot] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<'pause' | 'resume' | null>(null);

  // Selected visit for quick intel modal
  const [selectedVisit, setSelectedVisit] = useState<SiteVisit | null>(null);
  const [assignedVentureTitle, setAssignedVentureTitle] = useState<string | null>(null);

  // Resolve assigned venture title for Project Managers
  useEffect(() => {
    if (userRole === 'manager' && propertyId) {
      supabase
        .from('re_properties')
        .select('title')
        .eq('id', propertyId)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.title) setAssignedVentureTitle(data.title);
        });
    } else {
      setAssignedVentureTitle(null);
    }
  }, [userRole, propertyId]);

  // Sync AI status from Supabase osmida_clients.ai_bot_active
  useEffect(() => {
    if (!client?.id) return;
    setAiPaused(client.ai_bot_active === false);
    supabase
      .from('osmida_clients')
      .select('ai_bot_active')
      .eq('id', client.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && typeof data.ai_bot_active === 'boolean') {
          setAiPaused(!data.ai_bot_active);
        }
      });
  }, [client?.id, client?.ai_bot_active]);

  const loadDashboardData = useCallback(async () => {
    if (!client?.id) return;
    setLoading(true);

    try {
      // 1. Fetch all scoped leads for accurate KPIs
      let leadsQuery = supabase
        .from('re_buyer_leads')
        .select('*, re_properties(title), re_agents(name)')
        .eq('client_id', client.id)
        .order('created_at', { ascending: false });

      if (userRole === 'agent' && agentId) {
        leadsQuery = leadsQuery.eq('agent_id', agentId);
      } else if (userRole === 'manager' && propertyId) {
        leadsQuery = leadsQuery.or(`property_id.eq.${propertyId},focus_property_id.eq.${propertyId}`);
      }

      const { data: leadsData } = await leadsQuery;
      if (leadsData) {
        setLeads(
          leadsData.map((l: any) => ({
            ...l,
            property_title: l.re_properties?.title,
            agent_name: l.re_agents?.name,
          }))
        );
      }

      // 2. Fetch site visits
      let visitsQuery = supabase
        .from('re_site_visits')
        .select('*, re_buyer_leads(name, phone, budget_min, budget_max, lead_score), re_properties(title), re_agents(name)')
        .eq('client_id', client.id)
        .order('scheduled_at', { ascending: true });

      if (userRole === 'agent' && agentId) {
        visitsQuery = visitsQuery.eq('agent_id', agentId);
      } else if (userRole === 'manager' && propertyId) {
        visitsQuery = visitsQuery.eq('property_id', propertyId);
      }

      const { data: visitsData } = await visitsQuery;
      if (visitsData) {
        setVisits(
          visitsData.map((v: any) => ({
            ...v,
            lead_name: v.re_buyer_leads?.name,
            lead_phone: v.re_buyer_leads?.phone,
            lead_score: v.re_buyer_leads?.lead_score,
            budget_min: v.re_buyer_leads?.budget_min,
            budget_max: v.re_buyer_leads?.budget_max,
            property_title: v.re_properties?.title,
            agent_name: v.re_agents?.name,
          }))
        );
      }
    } catch (err) {
      console.error('Failed to load executive dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [client?.id, userRole, agentId, propertyId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Realtime auto-refresh when n8n creates/updates leads or site visits
  useEffect(() => {
    if (!client?.id) return;
    const channel = supabase
      .channel(`dashboard-live-${client.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 're_buyer_leads', filter: `client_id=eq.${client.id}` },
        () => { loadDashboardData(); }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 're_site_visits', filter: `client_id=eq.${client.id}` },
        () => { loadDashboardData(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [client?.id, loadDashboardData]);

  // Handle master AI pause toggle (persists to osmida_clients.ai_bot_active for n8n)
  async function toggleAiStatus(action: 'pause' | 'resume') {
    if (!client?.id) return;
    setPausingBot(true);

    try {
      const willBePaused = action === 'pause';
      const { error } = await supabase
        .from('osmida_clients')
        .update({ ai_bot_active: !willBePaused })
        .eq('id', client.id);

      if (error) {
        console.error('Failed to update AI bot status in DB:', error);
        return;
      }

      setAiPaused(willBePaused);

      // Audit log the AI kill switch action
      await logAuditEvent({
        clientId: client.id,
        action: willBePaused ? 'ai_bot_emergency_paused' : 'ai_bot_resumed',
        entityType: 'client',
        entityId: client.id,
        metadata: {
          client_name: client.name,
          triggered_by: user?.email,
          role: userRole,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      console.error('Error toggling AI switch:', err);
    } finally {
      setPausingBot(false);
      setShowConfirmModal(false);
      setPendingAction(null);
    }
  }

  // Key performance calculations
  const totalLeadsCount = leads.length;
  const hotLeads = leads.filter((l) => l.lead_score === 'hot');
  const handoffLeads = leads.filter((l) => l.bot_paused);
  const aiHandledCount = leads.filter((l) => !l.bot_paused).length;
  const aiAutomationRate = totalLeadsCount > 0 ? Math.round((aiHandledCount / totalLeadsCount) * 100) : 100;
  const [resumingLeadId, setResumingLeadId] = useState<string | null>(null);

  async function handleResumeLeadBot(leadId: string) {
    if (!client?.id) return;
    setResumingLeadId(leadId);
    try {
      const { error } = await supabase
        .from('re_buyer_leads')
        .update({ bot_paused: false, handoff_reason: null, handoff_at: null })
        .eq('id', leadId)
        .eq('client_id', client.id);

      if (!error) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? { ...l, bot_paused: false, handoff_reason: null, handoff_at: null } : l))
        );
        await logAuditEvent({
          clientId: client.id,
          action: 'bot_resumed',
          entityType: 'lead',
          entityId: leadId,
          metadata: { source: 'owner_dashboard_handoff_queue' },
        });
      }
    } catch (err) {
      console.error('Failed to resume lead bot:', err);
    } finally {
      setResumingLeadId(null);
    }
  }
  const now = new Date();

  // Find upcoming visits (from today onward)
  const upcomingVisits = visits.filter((v) => {
    const vDate = new Date(v.scheduled_at);
    return (
      vDate >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) &&
      (v.status === 'scheduled' || v.status === 'confirmed')
    );
  });

  // Calculate upcoming weekend visits (Saturday / Sunday)
  const weekendVisits = upcomingVisits.filter((v) => {
    const day = new Date(v.scheduled_at).getDay();
    return day === 0 || day === 6; // 0 = Sun, 6 = Sat
  });

  if (isAdmin && !isImpersonating) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-text-muted">
        Redirecting to Master Admin Panel...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header & Live Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-text-primary tracking-tight">
              {userRole === 'agent'
                ? 'My Sales Workspace'
                : userRole === 'manager'
                ? 'Project Command Center'
                : 'Executive Command Center'}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent/15 text-accent border border-accent/30">
              <Sparkles className="w-3 h-3" /> Osmida AI
            </span>
          </div>
          <p className="text-sm text-text-muted mt-1 flex flex-wrap items-center gap-2">
            <span>
              {userRole === 'agent' ? 'Your assigned leads & site visits for ' : 'Real-time intelligence for '}
              <span className="text-text-secondary font-medium">{client?.name || 'Your Ventures'}</span>
            </span>
            {userRole === 'manager' && assignedVentureTitle && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-accent/15 text-accent border border-accent/30">
                <Building2 className="w-3.5 h-3.5" />
                {assignedVentureTitle}
              </span>
            )}
          </p>
        </div>

        <button
          onClick={loadDashboardData}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-secondary text-text-secondary hover:text-text-primary border border-border hover:border-accent/40 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-accent' : ''}`} />
          Refresh Live Data
        </button>
      </div>

      {/* 2. INSTANT AI KILL SWITCH / MASTER PAUSE BANNER (Owner / Admin only) */}
      {(userRole === 'owner' || isAdmin) && (
      <div
        className={`rounded-2xl border p-5 transition-all duration-300 shadow-lg ${
          aiPaused
            ? 'bg-saffron/10 border-saffron/40 shadow-saffron/5'
            : 'bg-gradient-to-r from-card via-[#0b2428] to-card border-accent/30 shadow-accent/5'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div
              className={`p-3 rounded-xl border flex-shrink-0 ${
                aiPaused
                  ? 'bg-saffron/20 border-saffron/40 text-saffron'
                  : 'bg-accent/20 border-accent/40 text-accent'
              }`}
            >
              {aiPaused ? <PauseCircle className="w-7 h-7" /> : <Bot className="w-7 h-7 animate-pulse" />}
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full ${
                    aiPaused ? 'bg-saffron animate-ping' : 'bg-green-400 animate-pulse'
                  }`}
                />
                <h3 className="text-base font-bold text-text-primary">
                  {aiPaused ? 'Osmida AI Engine is PAUSED' : 'Osmida AI Engine is LIVE & ACTIVE'}
                </h3>
                <span
                  className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded ${
                    aiPaused ? 'bg-saffron/20 text-saffron' : 'bg-green-500/20 text-green-400'
                  }`}
                >
                  {aiPaused ? 'Manual Mode' : 'Automated 24/7'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-text-muted mt-1 max-w-2xl">
                {aiPaused
                  ? 'WhatsApp automated replies are currently suspended. All incoming buyer inquiries require human sales agent intervention.'
                  : 'Instantly qualifying WhatsApp buyer inquiries, sharing brochures, checking budgets, and locking in site visits.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-center">
            {aiPaused ? (
              <button
                onClick={() => {
                  setPendingAction('resume');
                  setShowConfirmModal(true);
                }}
                disabled={pausingBot}
                className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-lg shadow-green-600/20 transition-all hover:scale-[1.02] active:scale-95"
              >
                <PlayCircle className="w-4 h-4" />
                Resume AI Engine
              </button>
            ) : (
              <button
                onClick={() => {
                  setPendingAction('pause');
                  setShowConfirmModal(true);
                }}
                disabled={pausingBot}
                className="flex items-center gap-2 px-5 py-2.5 bg-saffron/20 hover:bg-saffron/30 text-saffron border border-saffron/40 rounded-xl text-xs sm:text-sm font-semibold transition-all hover:scale-[1.02] active:scale-95"
              >
                <PauseCircle className="w-4 h-4" />
                Emergency Pause AI
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* 3. FOUR CORE EXECUTIVE METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Leads */}
        <div className="bg-card border border-border rounded-xl p-5 hover:border-accent/30 transition-colors">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Inquiries</span>
            <div className="p-2 bg-secondary rounded-lg text-accent">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-text-primary">{totalLeadsCount}</span>
            <span className="text-xs text-green-400 font-semibold bg-green-500/10 px-1.5 py-0.5 rounded">
              Active Pipeline
            </span>
          </div>
          <p className="text-xs text-text-muted mt-2">Captured via WhatsApp & Ads</p>
        </div>

        {/* Metric 2: Hot Qualified Buyers */}
        <div className="bg-card border border-border rounded-xl p-5 hover:border-accent/30 transition-colors">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Hot Qualified Buyers</span>
            <div className="p-2 bg-hot/10 rounded-lg text-hot">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-hot">{hotLeads.length}</span>
            <span className="text-xs text-text-muted font-normal">
              ({totalLeadsCount > 0 ? Math.round((hotLeads.length / totalLeadsCount) * 100) : 0}% of leads)
            </span>
          </div>
          <p className="text-xs text-text-muted mt-2">Verified budget & high purchase intent</p>
        </div>

        {/* Metric 3: Upcoming Site Visits */}
        <div className="bg-card border border-border rounded-xl p-5 hover:border-accent/30 transition-colors">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Upcoming Visits</span>
            <div className="p-2 bg-saffron/10 rounded-lg text-saffron">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-text-primary">{upcomingVisits.length}</span>
            <span className="text-xs text-saffron font-semibold bg-saffron/10 px-1.5 py-0.5 rounded">
              {weekendVisits.length} This Weekend
            </span>
          </div>
          <p className="text-xs text-text-muted mt-2">Crucial for project sales velocity</p>
        </div>

        {/* Metric 4: AI Response Speed & Automation */}
        <div className="bg-card border border-border rounded-xl p-5 hover:border-accent/30 transition-colors">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">AI Automation Rate</span>
            <div className="p-2 bg-accent/10 rounded-lg text-accent">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-text-primary">{aiAutomationRate}%</span>
            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${aiPaused ? 'text-saffron bg-saffron/10' : 'text-green-400 bg-green-500/10'}`}>
              {aiPaused ? 'Engine Paused' : `${aiHandledCount}/${totalLeadsCount} Active`}
            </span>
          </div>
          <p className="text-xs text-text-muted mt-2">Zero wait-time for prospective buyers</p>
        </div>
      </div>

      {/* 3.5 NEEDS HUMAN ATTENTION — LIVE HANDOFF QUEUE */}
      {handoffLeads.length > 0 && (
        <div className="bg-card border border-saffron/40 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-saffron/15 text-saffron rounded-lg">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary flex items-center gap-2">
                  Needs Human Attention
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-saffron/20 text-saffron">
                    {handoffLeads.length}
                  </span>
                </h2>
                <p className="text-xs text-text-muted">
                  AI paused for these buyers — follow up or hand back to Osmida AI
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/leads"
              className="text-xs font-medium text-accent hover:text-accent-hover flex items-center gap-1"
            >
              Manage All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {handoffLeads.slice(0, 5).map((l) => (
              <div
                key={l.id}
                className="p-3.5 rounded-xl bg-secondary/70 border border-border hover:border-saffron/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-text-primary truncate">
                      {l.name || l.phone || 'Buyer'}
                    </p>
                    <Badge score={l.lead_score} />
                    {l.agent_name && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-card border border-border text-text-secondary">
                        Agent: {l.agent_name}
                      </span>
                    )}
                    <span className="text-[11px] text-text-muted">
                      {timeAgo(l.handoff_at || l.last_inbound_at || l.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-saffron mt-1 truncate">
                    {l.handoff_reason || 'Paused for human follow-up'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {l.phone && (
                    <>
                      <a
                        href={`https://wa.me/${l.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20 transition-colors"
                        title="WhatsApp Buyer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={`tel:${l.phone}`}
                        className="p-2 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent border border-accent/20 transition-colors"
                        title="Call Buyer"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}
                  <Link
                    href={`/dashboard/leads/${l.id}`}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-secondary hover:bg-card text-text-secondary hover:text-text-primary border border-border transition-colors"
                  >
                    Chat
                  </Link>
                  <button
                    onClick={() => handleResumeLeadBot(l.id)}
                    disabled={resumingLeadId === l.id}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 transition-colors disabled:opacity-50"
                  >
                    {resumingLeadId === l.id ? 'Resuming...' : 'Resume AI'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. TWO-COLUMN EXECUTIVE FOCUS SECTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: CRUCIAL WEEKEND & UPCOMING SITE VISITS */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-saffron/10 text-saffron rounded-lg">
                  <Calendar className="w-4 h-4" />
                </div>
                <h2 className="text-base font-semibold text-text-primary">
                  Site Visits Spotlight
                </h2>
              </div>
              <Link
                href="/dashboard/visits"
                className="text-xs font-medium text-accent hover:text-accent-hover flex items-center gap-1 transition-colors"
              >
                Full Calendar <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingVisits.length === 0 ? (
              <div className="text-center py-10 bg-secondary/40 rounded-xl border border-dashed border-border">
                <CalendarCheck className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-50" />
                <p className="text-sm text-text-secondary font-medium">No site visits scheduled yet</p>
                <p className="text-xs text-text-muted mt-1">
                  Osmida AI automatically schedules visits during WhatsApp qualification.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingVisits.slice(0, 4).map((v: any) => {
                  const visitDate = new Date(v.scheduled_at);
                  const isWeekend = visitDate.getDay() === 0 || visitDate.getDay() === 6;

                  return (
                    <div
                      key={v.id}
                      className="p-3.5 rounded-xl bg-secondary/60 hover:bg-secondary border border-border hover:border-accent/30 transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-semibold text-text-primary truncate">
                            {v.lead_name || 'Buyer'}
                          </p>
                          {isWeekend && (
                            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-saffron/20 text-saffron border border-saffron/30">
                              Weekend
                            </span>
                          )}
                          <Badge status={v.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                          <span className="flex items-center gap-1 text-text-secondary">
                            <Clock className="w-3 h-3 text-accent" />
                            {formatDateTime(v.scheduled_at)}
                          </span>
                          {v.property_title && (
                            <span className="flex items-center gap-1 truncate">
                              <Building2 className="w-3 h-3" />
                              {v.property_title}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedVisit(v)}
                        className="flex-shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg bg-accent/10 hover:bg-accent/20 text-accent border border-accent/25 transition-colors"
                      >
                        Who is Visiting?
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
            <span>Weekend traffic drives ~85% of real estate closures</span>
            <Link href="/dashboard/visits" className="text-accent hover:underline">
              View all ({visits.length})
            </Link>
          </div>
        </div>

        {/* Right Column: TOP HOT QUALIFIED BUYERS REQUIRING ATTENTION */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-hot/10 text-hot rounded-lg">
                  <Flame className="w-4 h-4" />
                </div>
                <h2 className="text-base font-semibold text-text-primary">
                  Hot Qualified Buyers
                </h2>
              </div>
              <Link
                href="/dashboard/leads"
                className="text-xs font-medium text-accent hover:text-accent-hover flex items-center gap-1 transition-colors"
              >
                All Leads <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {hotLeads.length === 0 ? (
              <div className="text-center py-10 bg-secondary/40 rounded-xl border border-dashed border-border">
                <Flame className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-50" />
                <p className="text-sm text-text-secondary font-medium">No hot leads right now</p>
                <p className="text-xs text-text-muted mt-1">
                  Osmida AI automatically marks leads &quot;Hot&quot; when budget and readiness align.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {hotLeads.slice(0, 4).map((l: any) => (
                  <div
                    key={l.id}
                    className="p-3.5 rounded-xl bg-secondary/60 hover:bg-secondary border border-border hover:border-accent/30 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-text-primary truncate">
                          {l.name || 'Anonymous Buyer'}
                        </p>
                        <Badge score={l.lead_score} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                        <span className="text-accent font-medium">
                          {formatBudgetRange(l.budget_min, l.budget_max)}
                        </span>
                        {l.property_title && (
                          <span className="truncate">{l.property_title}</span>
                        )}
                        <span className="text-[11px] opacity-75">{timeAgo(l.created_at)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {l.phone && (
                        <>
                          <a
                            href={`https://wa.me/${l.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20 transition-colors"
                            title="WhatsApp Buyer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`tel:${l.phone}`}
                            className="p-2 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent border border-accent/20 transition-colors"
                            title="Direct Call"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}
                      <Link
                        href={`/dashboard/leads/${l.id}`}
                        className="px-2.5 py-1.5 text-xs rounded-lg bg-secondary hover:bg-card text-text-secondary hover:text-text-primary border border-border transition-colors"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
            <span>Fastest outreach = highest conversion rate</span>
            <Link href="/dashboard/leads" className="text-accent hover:underline">
              View all ({leads.length})
            </Link>
          </div>
        </div>
      </div>

      {/* 5. CONFIRMATION MODAL FOR MASTER AI KILL SWITCH */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`p-3 rounded-xl ${
                  pendingAction === 'pause' ? 'bg-saffron/15 text-saffron' : 'bg-green-500/15 text-green-400'
                }`}
              >
                {pendingAction === 'pause' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-bold text-text-primary">
                  {pendingAction === 'pause' ? 'Emergency Pause AI?' : 'Resume Osmida AI Engine?'}
                </h3>
                <p className="text-xs text-text-muted">Master WhatsApp Bot Control</p>
              </div>
            </div>

            <p className="text-sm text-text-secondary mb-6 leading-relaxed">
              {pendingAction === 'pause'
                ? 'Are you sure you want to pause Osmida AI across your WhatsApp channels? Automated replies will stop immediately, requiring your sales staff to reply manually to all incoming buyers.'
                : 'Resume automated 24/7 AI lead qualification, instant responses, and automated site visit booking?'}
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  setPendingAction(null);
                }}
                className="px-4 py-2 text-sm rounded-lg bg-secondary text-text-secondary hover:text-text-primary border border-border transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => pendingAction && toggleAiStatus(pendingAction)}
                className={`px-5 py-2 text-sm font-semibold rounded-lg text-white shadow-lg transition-all ${
                  pendingAction === 'pause'
                    ? 'bg-saffron hover:bg-saffron-hover shadow-saffron/20'
                    : 'bg-green-600 hover:bg-green-500 shadow-green-600/20'
                }`}
              >
                {pendingAction === 'pause' ? 'Yes, Pause AI' : 'Yes, Resume AI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. WHO IS VISITING? QUICK INTELLIGENCE MODAL */}
      {selectedVisit && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between border-b border-border pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-text-primary">
                    {selectedVisit.lead_name || 'Prospective Buyer'}
                  </h3>
                  <Badge score={(selectedVisit as any).lead_score} />
                </div>
                <p className="text-xs text-text-muted mt-0.5">Verified Visitor Intelligence Profile</p>
              </div>
              <button
                onClick={() => setSelectedVisit(null)}
                className="text-text-muted hover:text-text-primary p-1 rounded-lg hover:bg-secondary"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {/* Scheduled Time Banner */}
              <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-5 h-5 text-accent" />
                  <div>
                    <p className="text-xs text-text-muted uppercase tracking-wider font-semibold">Scheduled Date & Time</p>
                    <p className="text-sm font-bold text-text-primary">
                      {formatDateTime(selectedVisit.scheduled_at)}
                    </p>
                  </div>
                </div>
                <Badge status={selectedVisit.status} />
              </div>

              {/* Buyer Details Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Direct Phone</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 select-all">
                    {(selectedVisit as any).lead_phone || 'Not shared'}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Estimated Budget</span>
                  <p className="text-sm font-semibold text-accent mt-0.5">
                    {formatBudgetRange(
                      (selectedVisit as any).budget_min,
                      (selectedVisit as any).budget_max
                    )}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Venture / Property</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 truncate">
                    {selectedVisit.property_title || 'General Venture'}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Assigned Sales Agent</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 truncate">
                    {selectedVisit.agent_name || 'Unassigned'}
                  </p>
                </div>
              </div>

              {/* Special Notes / Instructions */}
              {selectedVisit.notes && (
                <div className="p-3 bg-secondary/50 rounded-xl border border-border text-xs text-text-secondary">
                  <span className="font-semibold text-text-primary block mb-1">Visit Notes:</span>
                  {selectedVisit.notes}
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-3">
                {(selectedVisit as any).lead_phone && (
                  <>
                    <a
                      href={`tel:${(selectedVisit as any).lead_phone}`}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent text-white font-semibold text-xs sm:text-sm hover:bg-accent-hover transition-colors shadow-lg shadow-accent/20"
                    >
                      <Phone className="w-4 h-4" /> Call Buyer
                    </a>
                    <a
                      href={`https://wa.me/${(selectedVisit as any).lead_phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 text-white font-semibold text-xs sm:text-sm hover:bg-green-500 transition-colors shadow-lg shadow-green-600/20"
                    >
                      <MessageSquare className="w-4 h-4" /> WhatsApp
                    </a>
                  </>
                )}
                <Link
                  href={`/dashboard/leads/${selectedVisit.lead_id}`}
                  className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-text-primary font-medium text-xs sm:text-sm border border-border transition-colors flex items-center gap-1.5"
                >
                  Full Profile <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
