'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import Badge from '@/components/Badge';
import { maskPhone, formatBudgetRange, timeAgo } from '@/lib/format';
import { Search, ChevronLeft, ChevronRight, Download, Loader2, X, User, Building2 } from 'lucide-react';
import Link from 'next/link';
import type { Lead } from '@/types';
import { logAuditEvent } from '@/lib/audit';
import { useAuth } from '@/context/AuthContext';

const PAGE_SIZE = 25;

const SCORE_OPTIONS = ['all', 'hot', 'warm', 'cold'] as const;
const STAGE_OPTIONS = ['all', 'new', 'qualifying', 'visit_booked', 'won', 'lost'] as const;
const SOURCE_OPTIONS = ['all', 'facebook_ads', 'google_ads', 'website', 'whatsapp', 'voice'] as const;

export default function LeadsPage() {
  const { userRole, agentId, propertyId, client } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [scoreFilter, setScoreFilter] = useState<string>('all');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [agentFilter, setAgentFilter] = useState<string>('all');
  const [ventureFilter, setVentureFilter] = useState<string>('all');
  const [agentsList, setAgentsList] = useState<{ id: string; name: string }[]>([]);
  const [venturesList, setVenturesList] = useState<{ id: string; title: string }[]>([]);

  // Fetch agents and ventures for owner/manager filters
  useEffect(() => {
    if (client?.id) {
      // Fetch ventures
      supabase
        .from('re_properties')
        .select('id, title')
        .eq('client_id', client.id)
        .order('title')
        .then(({ data }) => {
          if (data) setVenturesList(data);
        });

      // Fetch agents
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

  const fetchLeads = useCallback(async () => {
    if (!client?.id) return;
    setLoading(true);
    let query = supabase
      .from('re_buyer_leads')
      .select('*, re_agents(name)', { count: 'exact' })
      .eq('client_id', client.id)
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    // Scoped queries: if agent, strictly limit to their assigned leads
    if (userRole === 'agent' && agentId) {
      query = query.eq('agent_id', agentId);
    } else if (agentFilter !== 'all') {
      query = query.eq('agent_id', agentFilter);
    }

    // Scoped queries: if project manager, strictly limit to their venture (supports both property_id & n8n focus_property_id)
    if (propertyId) {
      query = query.or(`property_id.eq.${propertyId},focus_property_id.eq.${propertyId}`);
    } else if (ventureFilter !== 'all') {
      query = query.or(`property_id.eq.${ventureFilter},focus_property_id.eq.${ventureFilter}`);
    }

    if (scoreFilter !== 'all') query = query.eq('lead_score', scoreFilter);
    if (stageFilter !== 'all') query = query.eq('stage', stageFilter);
    if (sourceFilter !== 'all') query = query.eq('source', sourceFilter);
    if (search.trim()) {
      query = query.or(`name.ilike.%${search.trim()}%,phone.ilike.%${search.trim()}%`);
    }

    const { data, count } = await query;

    if (data) {
      setLeads(
        data.map((l: Record<string, unknown>) => ({
          ...l,
          agent_name: (l.re_agents as Record<string, string> | null)?.name ?? null,
        })) as Lead[]
      );
    }
    setTotal(count ?? 0);
    setLoading(false);
  }, [client?.id, page, scoreFilter, stageFilter, sourceFilter, agentFilter, ventureFilter, search, userRole, agentId, propertyId]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Reset page on filter change
  useEffect(() => {
    setPage(0);
  }, [scoreFilter, stageFilter, sourceFilter, search]);

  const [exporting, setExporting] = useState(false);
  const [newLeadToast, setNewLeadToast] = useState<{ id: string; name: string; score: string | null } | null>(null);

  // Realtime: prepend new leads and trigger toast
  useEffect(() => {
    const channel = supabase
      .channel('leads-list')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 're_buyer_leads' },
        (payload) => {
          const newLead = payload.new as Lead;
          // Scoping guards: do not pop up leads that belong to other agents or ventures
          if (newLead.client_id && client?.id && newLead.client_id !== client.id) return;
          if (userRole === 'agent' && agentId && newLead.agent_id !== agentId) return;
          if (propertyId && newLead.property_id !== propertyId) return;

          if (page === 0) {
            setLeads((prev) => [newLead, ...prev.slice(0, PAGE_SIZE - 1)]);
            setTotal((prev) => prev + 1);
          }
          setNewLeadToast({
            id: newLead.id,
            name: newLead.name || 'New Customer',
            score: newLead.lead_score,
          });
          setTimeout(() => {
            setNewLeadToast(null);
          }, 8000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [page]);

  const handleExportCSV = async () => {
    if (!client?.id) return;
    try {
      setExporting(true);
      let query = supabase
        .from('re_buyer_leads')
        .select('*, re_agents(name)')
        .eq('client_id', client.id)
        .order('created_at', { ascending: false });

      if (userRole === 'agent' && agentId) {
        query = query.eq('agent_id', agentId);
      } else if (agentFilter !== 'all') {
        query = query.eq('agent_id', agentFilter);
      }

      // Scoped export: if project manager, strictly export their venture
      if (propertyId) {
        query = query.eq('property_id', propertyId);
      } else if (ventureFilter !== 'all') {
        query = query.eq('property_id', ventureFilter);
      }

      if (scoreFilter !== 'all') query = query.eq('lead_score', scoreFilter);
      if (stageFilter !== 'all') query = query.eq('stage', stageFilter);
      if (sourceFilter !== 'all') query = query.eq('source', sourceFilter);
      if (search.trim()) {
        query = query.or(`name.ilike.%${search.trim()}%,phone.ilike.%${search.trim()}%`);
      }

      const { data, error } = await query;
      if (error || !data) throw error;

      const headers = [
        'ID',
        'Customer Name',
        'Phone Number',
        'Lead Score',
        'Stage',
        'Property Interest',
        'Budget Min',
        'Budget Max',
        'Preferred Areas',
        'Purpose',
        'Language',
        'Source',
        'Assigned Agent',
        'Bot Paused',
        'Created Date',
        'Last Inbound',
      ];

      const csvRows = [
        headers.join(','),
        ...data.map((l: any) => {
          const agentName = l.re_agents?.name || '';
          const areas = Array.isArray(l.preferred_areas) ? l.preferred_areas.join('; ') : '';
          return [
            `"${l.id || ''}"`,
            `"${(l.name || '').replace(/"/g, '""')}"`,
            `"${l.phone || ''}"`,
            `"${l.lead_score || ''}"`,
            `"${l.stage || ''}"`,
            `"${(l.property_type_interest || '').replace(/"/g, '""')}"`,
            l.budget_min || '',
            l.budget_max || '',
            `"${areas.replace(/"/g, '""')}"`,
            `"${l.purpose || ''}"`,
            `"${l.language || ''}"`,
            `"${l.source || ''}"`,
            `"${agentName.replace(/"/g, '""')}"`,
            l.bot_paused ? 'Yes' : 'No',
            `"${l.created_at || ''}"`,
            `"${l.last_inbound_at || ''}"`,
          ].join(',');
        }),
      ];

      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `leads_export_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      await logAuditEvent({
        action: 'lead_exported',
        entityType: 'lead',
        metadata: {
          total_exported: data.length,
          filters: { score: scoreFilter, stage: stageFilter, source: sourceFilter, search: search.trim() },
        },
      });
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-text-primary">Leads</h1>
          <p className="text-xs sm:text-sm text-text-muted">{total} total leads</p>
        </div>

        <button
          onClick={handleExportCSV}
          disabled={exporting || total === 0}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-secondary hover:bg-card border border-border text-xs sm:text-sm font-medium text-text-primary transition-colors disabled:opacity-50 self-start sm:self-auto shadow-sm"
          title="Export filtered leads to Excel / CSV"
        >
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin text-accent" />
          ) : (
            <Download className="w-4 h-4 text-accent" />
          )}
          <span>{exporting ? 'Exporting...' : 'Export to CSV'}</span>
        </button>
      </div>

      {/* Realtime Lead Alert Banner */}
      {newLeadToast && (
        <div className="flex items-center justify-between p-3 sm:p-3.5 rounded-xl bg-accent/10 border border-accent/30 text-accent animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent"></span>
            </span>
            <span className="text-xs sm:text-sm font-medium">
              ⚡ New WhatsApp Lead Captured:{' '}
              <Link href={`/dashboard/leads/${newLeadToast.id}`} className="font-bold underline">
                {newLeadToast.name}
              </Link>
              {newLeadToast.score && ` (${newLeadToast.score.toUpperCase()})`}
            </span>
          </div>
          <button
            onClick={() => setNewLeadToast(null)}
            className="text-text-muted hover:text-text-primary p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0 sm:min-w-[200px] sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder="Search name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-card border border-border rounded-lg pl-9 pr-4 py-2.5 sm:py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <select
            value={scoreFilter}
            onChange={(e) => setScoreFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2.5 sm:py-2 text-sm text-text-secondary focus:outline-none focus:border-accent shrink-0"
          >
            {SCORE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s === 'all' ? 'All Scores' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2.5 sm:py-2 text-sm text-text-secondary focus:outline-none focus:border-accent shrink-0"
          >
            {STAGE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s === 'all' ? 'All Stages' : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2.5 sm:py-2 text-sm text-text-secondary focus:outline-none focus:border-accent shrink-0"
          >
            {SOURCE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s === 'all' ? 'All Sources' : s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option>
            ))}
          </select>

          {/* Owner / General Manager: Filter by Venture */}
          {!propertyId && venturesList.length > 0 && (
            <select
              value={ventureFilter}
              onChange={(e) => setVentureFilter(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 sm:py-2 text-sm text-text-secondary focus:outline-none focus:border-accent shrink-0"
            >
              <option value="all">All Ventures</option>
              {venturesList.map((v) => (
                <option key={v.id} value={v.id}>{v.title}</option>
              ))}
            </select>
          )}

          {/* Project Manager: Locked Venture Indicator */}
          {propertyId && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-saffron/10 border border-saffron/30 text-xs font-semibold text-saffron shrink-0">
              <Building2 className="w-3.5 h-3.5" />
              {venturesList.find((v) => v.id === propertyId)?.title || 'Assigned Project'}
            </span>
          )}

          {/* Owner / Manager: Filter by Agent */}
          {userRole !== 'agent' && agentsList.length > 0 && (
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 sm:py-2 text-sm text-text-secondary focus:outline-none focus:border-accent shrink-0"
            >
              <option value="all">All Agents</option>
              {agentsList.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          )}

          {/* Ground Agent: Indicator */}
          {userRole === 'agent' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-xs font-medium text-accent shrink-0">
              <User className="w-3.5 h-3.5" />
              My Assigned Leads
            </span>
          )}
        </div>
      </div>

      {/* Mobile card view */}
      <div className="block sm:hidden space-y-3">
        {loading ? (
          [...Array(5)].map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-4 animate-pulse">
              <div className="h-4 bg-secondary rounded w-2/3 mb-2" />
              <div className="h-3 bg-secondary rounded w-1/2 mb-2" />
              <div className="h-3 bg-secondary rounded w-1/3" />
            </div>
          ))
        ) : leads.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-text-muted">
            No leads found
          </div>
        ) : (
          leads.map((lead) => (
            <Link
              key={lead.id}
              href={`/dashboard/leads/${lead.id}`}
              className="block bg-card border border-border rounded-xl p-4 hover:border-accent/40 transition-colors active:bg-secondary/50"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-text-primary text-sm truncate">
                    {lead.name || 'Unknown'}
                    {lead.bot_paused && (
                      <span className="ml-2 text-[10px] bg-warm/15 text-warm px-1.5 py-0.5 rounded">Human</span>
                    )}
                  </p>
                  <p className="text-xs text-text-muted font-mono mt-0.5">{maskPhone(lead.phone)}</p>
                </div>
                <div className="flex gap-1.5 shrink-0 ml-2">
                  {lead.lead_score && <Badge label={lead.lead_score} type="score" />}
                  {lead.stage && <Badge label={lead.stage} type="stage" />}
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-text-muted">
                <span className="capitalize">{lead.source?.replace(/_/g, ' ') || '—'}</span>
                <span>•</span>
                <span>{lead.property_type_interest || '—'}</span>
                <span>•</span>
                <span>{timeAgo(lead.created_at)}</span>
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Table — hidden on mobile */}
      <div className="hidden sm:block bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Name</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Phone</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden md:table-cell">Type</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden lg:table-cell">Budget</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Score</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden sm:table-cell">Source</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider">Stage</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden lg:table-cell">Created</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase tracking-wider hidden xl:table-cell">Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                [...Array(10)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(9)].map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-secondary rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-text-muted">
                    No leads found
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="hover:bg-secondary/50 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/leads/${lead.id}`}
                        className="font-medium text-text-primary hover:text-accent transition-colors"
                      >
                        {lead.name || 'Unknown'}
                        {lead.bot_paused && (
                          <span className="ml-2 text-[10px] bg-warm/15 text-warm px-1.5 py-0.5 rounded">Human</span>
                        )}
                        {lead.opted_out && (
                          <span className="ml-2 text-[10px] bg-cold/15 text-cold px-1.5 py-0.5 rounded">Unsub</span>
                        )}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-text-secondary font-mono text-xs">
                      {maskPhone(lead.phone)}
                    </td>
                    <td className="px-4 py-3 text-text-secondary hidden md:table-cell">
                      {lead.property_type_interest || '—'}
                    </td>
                    <td className="px-4 py-3 text-text-secondary hidden lg:table-cell text-xs">
                      {formatBudgetRange(lead.budget_min, lead.budget_max)}
                    </td>
                    <td className="px-4 py-3">
                      {lead.lead_score ? <Badge label={lead.lead_score} type="score" /> : '—'}
                    </td>
                    <td className="px-4 py-3 text-text-secondary hidden sm:table-cell text-xs capitalize">
                      {lead.source?.replace(/_/g, ' ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {lead.stage ? <Badge label={lead.stage} type="stage" /> : '—'}
                    </td>
                    <td className="px-4 py-3 text-text-muted text-xs hidden lg:table-cell">
                      {timeAgo(lead.created_at)}
                    </td>
                    <td className="px-4 py-3 text-text-secondary text-xs hidden xl:table-cell">
                      {lead.agent_name || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-text-muted">
              Page {page + 1} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="p-1.5 rounded-lg bg-secondary border border-border text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="p-1.5 rounded-lg bg-secondary border border-border text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile pagination */}
      {totalPages > 1 && (
        <div className="flex sm:hidden items-center justify-between px-1 py-2">
          <p className="text-xs text-text-muted">
            Page {page + 1} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="p-2 rounded-lg bg-card border border-border text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="p-2 rounded-lg bg-card border border-border text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
