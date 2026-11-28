'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import Badge from '@/components/Badge';
import { formatDateTime, formatDate, formatBudgetRange } from '@/lib/format';
import {
  CalendarCheck,
  Calendar as CalendarIcon,
  List,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Building2,
  X,
  Sparkles,
  Phone,
  MessageSquare,
  ExternalLink,
  Flame,
  CheckCircle2,
  AlertCircle,
  Filter,
} from 'lucide-react';
import type { SiteVisit } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { logAuditEvent } from '@/lib/audit';
import Link from 'next/link';

const STATUS_OPTIONS = ['all', 'scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;

// Timeline range options requested by real estate owners
const TIMELINE_OPTIONS = [
  { id: 'upcoming', label: 'Today & Upcoming' },
  { id: 'this_weekend', label: 'This Weekend (Sat-Sun)' },
  { id: 'this_month', label: 'This Month' },
  { id: 'past', label: 'Past Completed' },
  { id: 'all_time', label: 'All Time (Since Joined)' },
] as const;

// Web Audio API notification chime
function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Autoplay restrictions
  }
}

export default function VisitsPage() {
  const { userRole, agentId, propertyId, client } = useAuth();
  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [timelineFilter, setTimelineFilter] = useState<string>('upcoming');
  const [ventureFilter, setVentureFilter] = useState<string>('all');
  const [agentFilter, setAgentFilter] = useState<string>('all');
  const [venturesList, setVenturesList] = useState<{ id: string; title: string }[]>([]);
  const [agentsList, setAgentsList] = useState<{ id: string; name: string }[]>([]);

  // View state: 'calendar' | 'table'
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');

  // Calendar month state
  const [currentDate, setCurrentDate] = useState(() => new Date());

  // Realtime notification banner
  const [newVisitToast, setNewVisitToast] = useState<{ id: string; lead_name?: string; date: string } | null>(null);

  // Visitor Intelligence Slide-Over Modal
  const [selectedVisitor, setSelectedVisitor] = useState<any | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch filter options (ventures & agents)
  useEffect(() => {
    if (client?.id) {
      supabase
        .from('re_properties')
        .select('id, title')
        .eq('client_id', client.id)
        .order('title')
        .then(({ data }) => {
          if (data) setVenturesList(data);
        });

      if (userRole !== 'agent') {
        supabase
          .from('re_agents')
          .select('id, name')
          .eq('client_id', client.id)
          .order('name')
          .then(({ data }) => {
            if (data) setAgentsList(data);
          });
      }
    }
  }, [client?.id, userRole]);

  const fetchVisits = useCallback(async () => {
    if (!client?.id) return;
    setLoading(true);
    let query = supabase
      .from('re_site_visits')
      .select('*, re_buyer_leads(name, phone, budget_min, budget_max, lead_score, stage), re_properties(title), re_agents(name)')
      .eq('client_id', client.id)
      .order('scheduled_at', { ascending: false });

    // Scoped query for Agent
    if (userRole === 'agent' && agentId) {
      query = query.eq('agent_id', agentId);
    } else if (agentFilter !== 'all') {
      query = query.eq('agent_id', agentFilter);
    }

    // Scoped query for Project Manager vs Owner
    if (propertyId) {
      query = query.eq('property_id', propertyId);
    } else if (ventureFilter !== 'all') {
      query = query.eq('property_id', ventureFilter);
    }

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;

    if (error) {
      setActionError(`Failed to load site visits: ${error.message}`);
    } else if (data) {
      setVisits(
        data.map((v: any) => ({
          ...v,
          lead_name: v.re_buyer_leads?.name ?? 'Prospective Buyer',
          lead_phone: v.re_buyer_leads?.phone ?? null,
          lead_score: v.re_buyer_leads?.lead_score ?? null,
          lead_stage: v.re_buyer_leads?.stage ?? null,
          budget_min: v.re_buyer_leads?.budget_min ?? null,
          budget_max: v.re_buyer_leads?.budget_max ?? null,
          property_title: v.re_properties?.title ?? '—',
          agent_name: v.re_agents?.name ?? '—',
        }))
      );
    }
    setLoading(false);
  }, [client?.id, statusFilter, ventureFilter, agentFilter, userRole, agentId, propertyId]);

  useEffect(() => {
    fetchVisits();
  }, [fetchVisits]);

  // Realtime listener for new visits booked by the WhatsApp Bot
  useEffect(() => {
    const channel = supabase
      .channel('visits-realtime-listener')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 're_site_visits' },
        (payload) => {
          const newVisit = payload.new as any;
          if (newVisit.client_id && client?.id && newVisit.client_id !== client.id) return;
          if (userRole === 'agent' && agentId && newVisit.agent_id !== agentId) return;
          if (propertyId && newVisit.property_id !== propertyId) return;

          fetchVisits();
          playNotificationChime();
          setNewVisitToast({
            id: newVisit.id,
            date: newVisit.scheduled_at,
          });
          setTimeout(() => {
            setNewVisitToast(null);
          }, 8000);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 're_site_visits' },
        (payload) => {
          const updatedVisit = payload.new as any;
          if (updatedVisit.client_id && client?.id && updatedVisit.client_id !== client.id) return;
          if (userRole === 'agent' && agentId && updatedVisit.agent_id !== agentId) return;
          if (propertyId && updatedVisit.property_id !== propertyId) return;
          fetchVisits();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchVisits]);

  async function updateVisitStatus(visitId: string, newStatus: string) {
    setActionError(null);
    const visit = visits.find((v) => v.id === visitId);
    const oldStatus = visit?.status;

    const { error } = await supabase
      .from('re_site_visits')
      .update({ status: newStatus })
      .eq('id', visitId);

    if (error) {
      setActionError(`Failed to update visit status: ${error.message}`);
      return;
    }

    setVisits((prev) =>
      prev.map((v) => (v.id === visitId ? { ...v, status: newStatus as SiteVisit['status'] } : v))
    );

    if (selectedVisitor && selectedVisitor.id === visitId) {
      setSelectedVisitor((prev: any) => ({ ...prev, status: newStatus }));
    }

    await logAuditEvent({
      action: 'visit_status_updated',
      entityType: 'visit',
      entityId: visitId,
      clientId: client?.id || null,
      metadata: { old_status: oldStatus, new_status: newStatus },
    });
  }

  async function updateFeedback(visitId: string, feedback: string) {
    setActionError(null);
    const { error } = await supabase
      .from('re_site_visits')
      .update({ feedback })
      .eq('id', visitId);

    if (error) {
      setActionError(`Failed to save visit feedback: ${error.message}`);
      return;
    }

    setVisits((prev) =>
      prev.map((v) => (v.id === visitId ? { ...v, feedback } : v))
    );
  }

  // Filter visits based on selected timeline
  const filteredVisits = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return visits.filter((v) => {
      const vDate = new Date(v.scheduled_at);

      if (timelineFilter === 'upcoming') {
        return vDate >= today;
      }
      if (timelineFilter === 'this_weekend') {
        const day = today.getDay();
        const daysToSat = (6 - day + 7) % 7;
        const satStart = new Date(today);
        satStart.setDate(today.getDate() + (day === 0 ? -1 : daysToSat));
        satStart.setHours(0, 0, 0, 0);

        const sunEnd = new Date(satStart);
        sunEnd.setDate(satStart.getDate() + 1);
        sunEnd.setHours(23, 59, 59, 999);

        return vDate >= satStart && vDate <= sunEnd;
      }
      if (timelineFilter === 'this_month') {
        return (
          vDate.getMonth() === today.getMonth() &&
          vDate.getFullYear() === today.getFullYear()
        );
      }
      if (timelineFilter === 'past') {
        return vDate < today || v.status === 'completed';
      }
      // 'all_time' returns everything
      return true;
    });
  }, [visits, timelineFilter]);

  // Auto navigate calendar month to match filtered visits if outside current month
  useEffect(() => {
    if (filteredVisits.length > 0) {
      const firstVisit = filteredVisits[0];
      const fDate = new Date(firstVisit.scheduled_at);
      if (fDate.getMonth() !== currentDate.getMonth() || fDate.getFullYear() !== currentDate.getFullYear()) {
        setCurrentDate(new Date(fDate.getFullYear(), fDate.getMonth(), 1));
      }
    }
  }, [timelineFilter, filteredVisits.length]);

  // Calendar Helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = useMemo(() => {
    return new Date(year, month + 1, 0).getDate();
  }, [year, month]);

  const firstDayOfWeek = useMemo(() => {
    return new Date(year, month, 1).getDay();
  }, [year, month]);

  const monthName = useMemo(() => {
    return currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  }, [currentDate]);

  // Group visits by "YYYY-MM-DD"
  const visitsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    filteredVisits.forEach((v) => {
      const d = new Date(v.scheduled_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!map[key]) map[key] = [];
      map[key].push(v);
    });
    return map;
  }, [filteredVisits]);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-text-primary flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 sm:w-6 sm:h-6 text-accent" />
              Site Visits Intelligence
            </h1>
            <span className="text-xs px-2 py-0.5 rounded bg-accent/15 text-accent font-semibold border border-accent/25">
              Osmida AI
            </span>
          </div>
          <p className="text-xs sm:text-sm text-text-muted mt-0.5">
            Showing <span className="text-text-primary font-semibold">{filteredVisits.length}</span> visits for selected timeline
          </p>
          {actionError && (
            <p className="text-xs text-red-400 mt-1 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{actionError}</span>
            </p>
          )}
        </div>

        {/* View Switcher & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Calendar vs Table Toggle */}
          <div className="flex bg-secondary p-1 rounded-lg border border-border">
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {/* TIMELINE DROPDOWN (PAST, PRESENT & ALL-TIME) */}
          <div className="flex items-center gap-1 bg-card border border-border rounded-lg px-2 py-1">
            <Filter className="w-3.5 h-3.5 text-accent" />
            <select
              value={timelineFilter}
              onChange={(e) => setTimelineFilter(e.target.value)}
              className="bg-transparent text-xs sm:text-sm text-text-primary font-medium focus:outline-none cursor-pointer"
            >
              {TIMELINE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-secondary text-text-primary">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-secondary focus:outline-none focus:border-accent"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s} className="bg-secondary text-text-primary">
                {s === 'all' ? 'All Statuses' : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </option>
            ))}
          </select>

          {/* Owner / Manager: Venture Filter */}
          {!propertyId && venturesList.length > 0 && (
            <select
              value={ventureFilter}
              onChange={(e) => setVentureFilter(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-secondary focus:outline-none focus:border-accent"
            >
              <option value="all" className="bg-secondary text-text-primary">All Ventures</option>
              {venturesList.map((v) => (
                <option key={v.id} value={v.id} className="bg-secondary text-text-primary">{v.title}</option>
              ))}
            </select>
          )}

          {/* Owner / Manager: Agent Filter */}
          {userRole !== 'agent' && agentsList.length > 0 && (
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-secondary focus:outline-none focus:border-accent"
            >
              <option value="all" className="bg-secondary text-text-primary">All Agents</option>
              {agentsList.map((a) => (
                <option key={a.id} value={a.id} className="bg-secondary text-text-primary">{a.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Interactive Timeline Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TIMELINE_OPTIONS.map((opt) => {
          const isSelected = timelineFilter === opt.id;
          const optCount = visits.filter((v) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const vDate = new Date(v.scheduled_at);
            if (opt.id === 'upcoming') return vDate >= today;
            if (opt.id === 'this_weekend') {
              const day = today.getDay();
              const daysToSat = (6 - day + 7) % 7;
              const satStart = new Date(today);
              satStart.setDate(today.getDate() + (day === 0 ? -1 : daysToSat));
              satStart.setHours(0, 0, 0, 0);
              const sunEnd = new Date(satStart);
              sunEnd.setDate(satStart.getDate() + 1);
              sunEnd.setHours(23, 59, 59, 999);
              return vDate >= satStart && vDate <= sunEnd;
            }
            if (opt.id === 'this_month') return vDate.getMonth() === today.getMonth() && vDate.getFullYear() === today.getFullYear();
            if (opt.id === 'past') return vDate < today || v.status === 'completed';
            return true;
          }).length;

          return (
            <button
              key={opt.id}
              onClick={() => setTimelineFilter(opt.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-accent text-white shadow-lg shadow-accent/25 scale-[1.02]'
                  : 'bg-card text-text-secondary border border-border hover:border-accent/40 hover:text-text-primary'
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-secondary text-accent'
                }`}
              >
                {optCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Featured Filtered Visits Cards (Instant Visual Feedback) */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider font-bold text-accent">Active Filter:</span>
            <span className="text-sm font-bold text-text-primary">
              {TIMELINE_OPTIONS.find((t) => t.id === timelineFilter)?.label}
            </span>
            <span className="text-xs text-text-muted">({filteredVisits.length} visits found)</span>
          </div>
          {timelineFilter !== 'all_time' && (
            <button
              onClick={() => setTimelineFilter('all_time')}
              className="text-xs text-accent hover:underline font-medium"
            >
              Reset to All Time
            </button>
          )}
        </div>

        {filteredVisits.length === 0 ? (
          <div className="text-center py-8">
            <CalendarCheck className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-40" />
            <p className="text-sm text-text-secondary font-medium">No site visits for this timeline</p>
            <p className="text-xs text-text-muted mt-1">Try clicking &quot;All Time&quot; to inspect all scheduled and past visits.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {filteredVisits.map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-xl bg-secondary border border-border hover:border-accent/40 transition-all flex flex-col justify-between gap-3 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-bold text-text-primary truncate">
                      {v.lead_name || 'Buyer'}
                    </span>
                    <Badge status={v.status} />
                  </div>
                  <div className="space-y-1 text-xs text-text-muted">
                    <div className="flex items-center gap-1.5 text-text-secondary font-medium">
                      <Clock className="w-3.5 h-3.5 text-accent" />
                      <span>{formatDateTime(v.scheduled_at)}</span>
                    </div>
                    {v.property_title && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{v.property_title}</span>
                      </div>
                    )}
                    {v.budget_min && (
                      <div className="text-accent font-semibold">
                        Budget: {formatBudgetRange(v.budget_min, v.budget_max)}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setSelectedVisitor(v)}
                  className="w-full py-1.5 px-3 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent font-semibold text-xs border border-accent/25 transition-colors text-center"
                >
                  Who is Visiting?
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Realtime Site Visit Alert Banner */}
      {newVisitToast && (
        <div className="flex items-center justify-between p-3 sm:p-3.5 rounded-xl bg-accent/15 border border-accent/40 text-accent animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent"></span>
            </span>
            <span className="text-xs sm:text-sm font-medium">
              🔔 <strong>New Site Visit Booked by Osmida AI!</strong> Scheduled for {formatDateTime(newVisitToast.date)}
            </span>
          </div>
          <button
            onClick={() => setNewVisitToast(null)}
            className="text-text-muted hover:text-text-primary p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= CALENDAR VIEW ================= */}
      {viewMode === 'calendar' && (
        <div className="bg-card border border-border rounded-xl p-4 sm:p-6 space-y-4 shadow-sm">
          {/* Calendar Header with Navigation */}
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-text-primary">{monthName}</h2>
              <button
                onClick={() => setCurrentDate(new Date())}
                className="text-xs bg-secondary hover:bg-card border border-border px-2.5 py-1 rounded text-text-secondary transition-colors"
              >
                Today
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg bg-secondary border border-border text-text-secondary hover:text-text-primary transition-colors"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg bg-secondary border border-border text-text-secondary hover:text-text-primary transition-colors"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs font-semibold text-text-muted">
            <div className="text-red-400">Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div className="text-accent font-bold">Sat</div>
          </div>

          {/* Calendar Day Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 auto-rows-fr">
            {/* Empty padding days from previous month */}
            {[...Array(firstDayOfWeek)].map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[90px] sm:min-h-[120px] rounded-lg bg-secondary/30 border border-transparent p-1.5" />
            ))}

            {/* Days in Month */}
            {[...Array(daysInMonth)].map((_, idx) => {
              const dayNum = idx + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayVisits = visitsByDate[dateStr] || [];
              const isToday =
                new Date().getDate() === dayNum &&
                new Date().getMonth() === month &&
                new Date().getFullYear() === year;

              const dayOfWeek = (firstDayOfWeek + idx) % 7;
              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

              return (
                <div
                  key={`day-${dayNum}`}
                  className={`min-h-[90px] sm:min-h-[120px] rounded-lg border p-1 sm:p-2 flex flex-col justify-between transition-colors ${
                    isToday
                      ? 'border-accent bg-accent/5'
                      : isWeekend
                      ? 'bg-secondary/60 border-border/70'
                      : 'bg-card border-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-bold ${
                        isToday
                          ? 'bg-accent text-white w-5 h-5 rounded-full flex items-center justify-center'
                          : isWeekend
                          ? 'text-accent'
                          : 'text-text-primary'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayVisits.length > 0 && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-accent/15 text-accent">
                        {dayVisits.length}
                      </span>
                    )}
                  </div>

                  {/* Visit items for this day */}
                  <div className="space-y-1 overflow-y-auto max-h-[85px] no-scrollbar">
                    {dayVisits.slice(0, 3).map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVisitor(v)}
                        className="w-full text-left bg-secondary hover:bg-card rounded p-1 border border-border text-[10px] sm:text-xs leading-tight hover:border-accent transition-all group"
                      >
                        <div className="font-semibold text-text-primary truncate group-hover:text-accent">
                          {v.lead_name}
                        </div>
                        <div className="text-text-muted flex items-center gap-1 text-[9px] truncate">
                          <Clock className="w-2.5 h-2.5 shrink-0 text-accent" />
                          <span>{new Date(v.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        {v.property_title && (
                          <div className="text-text-secondary text-[9px] truncate font-medium">{v.property_title}</div>
                        )}
                      </button>
                    ))}
                    {dayVisits.length > 3 && (
                      <div className="text-[9px] text-text-muted text-center font-medium">
                        +{dayVisits.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TABLE VIEW ================= */}
      {viewMode === 'table' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Date & Time</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Buyer</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Property</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden sm:table-cell">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Status</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Buyer Intel</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden lg:table-cell">Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  [...Array(6)].map((_, i) => (
                    <tr key={i}>
                      {[...Array(7)].map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-secondary rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filteredVisits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-text-muted">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <CalendarCheck className="w-8 h-8 opacity-40 text-text-muted" />
                        <p className="font-semibold text-text-secondary text-sm">
                          No visits found for &quot;{TIMELINE_OPTIONS.find((t) => t.id === timelineFilter)?.label}&quot;
                        </p>
                        <p className="text-xs text-text-muted">
                          Switch timeline to &quot;All Time&quot; or &quot;Today &amp; Upcoming&quot; to inspect all scheduled visits.
                        </p>
                        <button
                          onClick={() => setTimelineFilter('all_time')}
                          className="mt-2 px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover transition-colors shadow-sm"
                        >
                          View All Time Visits
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredVisits.map((visit) => (
                    <tr key={visit.id} className="hover:bg-secondary/40 transition-colors">
                      <td className="px-4 py-3 text-text-primary text-xs whitespace-nowrap">
                        {formatDateTime(visit.scheduled_at)}
                      </td>
                      <td className="px-4 py-3 text-text-primary font-medium">
                        <div className="flex items-center gap-1.5">
                          <span>{visit.lead_name || 'Prospective Buyer'}</span>
                          {visit.lead_score && <Badge score={visit.lead_score} />}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-secondary hidden md:table-cell">
                        {visit.property_title || '—'}
                      </td>
                      <td className="px-4 py-3 text-text-secondary hidden sm:table-cell">
                        {visit.agent_name || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={visit.status}
                          onChange={(e) => updateVisitStatus(visit.id, e.target.value)}
                          className="bg-secondary border border-border rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-accent"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="no_show">No Show</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => setSelectedVisitor(visit)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 transition-colors"
                        >
                          Who is Visiting?
                        </button>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <input
                          type="text"
                          defaultValue={visit.feedback || ''}
                          placeholder="Add feedback..."
                          onBlur={(e) => {
                            if (e.target.value !== (visit.feedback || '')) {
                              updateFeedback(visit.id, e.target.value);
                            }
                          }}
                          className="bg-secondary border border-border rounded px-2 py-1 text-xs text-text-primary placeholder:text-text-muted w-full focus:outline-none focus:border-accent"
                        >
                        </input>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= WHO IS VISITING? SLIDE-OVER INTELLIGENCE MODAL ================= */}
      {selectedVisitor && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between border-b border-border pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-text-primary">
                    {selectedVisitor.lead_name || 'Prospective Buyer'}
                  </h3>
                  {selectedVisitor.lead_score && <Badge score={selectedVisitor.lead_score} />}
                </div>
                <p className="text-xs text-text-muted mt-0.5">Buyer Intelligence & Site Visit Dossier</p>
              </div>
              <button
                onClick={() => setSelectedVisitor(null)}
                className="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-secondary text-sm"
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
                    <p className="text-xs text-text-muted uppercase tracking-wider font-semibold">Scheduled Visit Date</p>
                    <p className="text-sm font-bold text-text-primary">
                      {formatDateTime(selectedVisitor.scheduled_at)}
                    </p>
                  </div>
                </div>
                <Badge status={selectedVisitor.status} />
              </div>

              {/* Buyer Intel Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Direct Phone</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 select-all">
                    {selectedVisitor.lead_phone || 'Not shared'}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Estimated Budget</span>
                  <p className="text-sm font-semibold text-accent mt-0.5">
                    {formatBudgetRange(selectedVisitor.budget_min, selectedVisitor.budget_max)}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Venture / Property</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 truncate">
                    {selectedVisitor.property_title || 'General Venture'}
                  </p>
                </div>

                <div className="p-3 bg-secondary rounded-xl border border-border">
                  <span className="text-xs text-text-muted block">Assigned Sales Agent</span>
                  <p className="text-sm font-semibold text-text-primary mt-0.5 truncate">
                    {selectedVisitor.agent_name || 'Unassigned'}
                  </p>
                </div>
              </div>

              {/* Status Update Quick Action */}
              <div className="p-3 bg-secondary/50 rounded-xl border border-border">
                <label className="text-xs text-text-muted block mb-1.5 font-medium">Update Visit Outcome</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {(['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => updateVisitStatus(selectedVisitor.id, st)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold capitalize border transition-all ${
                        selectedVisitor.status === st
                          ? 'bg-accent text-white border-accent shadow-sm'
                          : 'bg-card text-text-secondary border-border hover:border-accent/40'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Special Notes / Feedback */}
              {selectedVisitor.notes && (
                <div className="p-3 bg-secondary/40 rounded-xl border border-border text-xs text-text-secondary">
                  <span className="font-semibold text-text-primary block mb-0.5">Visit Notes from Bot:</span>
                  {selectedVisitor.notes}
                </div>
              )}

              {/* Direct Outreach Call / WhatsApp Buttons */}
              <div className="pt-2 flex items-center gap-3">
                {selectedVisitor.lead_phone && (
                  <>
                    <a
                      href={`tel:${selectedVisitor.lead_phone}`}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent text-white font-semibold text-xs sm:text-sm hover:bg-accent-hover transition-colors shadow-lg shadow-accent/20"
                    >
                      <Phone className="w-4 h-4" /> Call Buyer
                    </a>
                    <a
                      href={`https://wa.me/${selectedVisitor.lead_phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 text-white font-semibold text-xs sm:text-sm hover:bg-green-500 transition-colors shadow-lg shadow-green-600/20"
                    >
                      <MessageSquare className="w-4 h-4" /> WhatsApp
                    </a>
                  </>
                )}
                {selectedVisitor.lead_id && (
                  <Link
                    href={`/dashboard/leads/${selectedVisitor.lead_id}`}
                    className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-text-primary font-medium text-xs sm:text-sm border border-border transition-colors flex items-center gap-1.5"
                  >
                    Lead History <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
