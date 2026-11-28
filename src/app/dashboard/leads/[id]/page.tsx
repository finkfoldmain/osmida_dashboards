'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Badge from '@/components/Badge';
import { maskPhone, formatBudgetRange, formatDate, formatDateTime, capitalizeFirst } from '@/lib/format';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  IndianRupee,
  Calendar,
  User,
  MessageSquare,
  Loader2,
  Eye,
  EyeOff,
  Bot,
  UserCheck,
  Send,
  Pause,
  Play,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  FileText,
  Building2,
} from 'lucide-react';
import type { Lead, ChatMessage, SiteVisit } from '@/types';
import { logAuditEvent } from '@/lib/audit';
import { useAuth } from '@/context/AuthContext';

// Pre-approved Meta WhatsApp templates for re-engaging leads past 24h
const APPROVED_TEMPLATES = [
  {
    id: 'site_visit_reminder',
    title: 'Site Visit Confirmation',
    category: 'UTILITY',
    text: 'Hi {name}, we are looking forward to welcoming you for your site visit. Please let us know if you need any directions or wish to adjust your timing.',
  },
  {
    id: 'price_sheet_brochure',
    title: 'Pricing Sheet & Floor Plans',
    category: 'MARKETING',
    text: 'Hi {name}, here is the latest pricing sheet and floor plan breakdown for your review. Would you like to schedule a quick walk-through?',
  },
  {
    id: 'callback_request',
    title: 'Quick Callback Request',
    category: 'UTILITY',
    text: 'Hello {name}, our property specialist tried reaching out regarding your requirements. What is a convenient time for a brief 2-minute call?',
  },
  {
    id: 'booking_offer',
    title: 'Pre-Launch Booking Benefit',
    category: 'MARKETING',
    text: 'Greetings {name}! We have a limited-period booking benefit on select units. Reply to this message to receive the complete offer details.',
  },
];

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { session, userRole } = useAuth();

  const [lead, setLead] = useState<Lead | null>(null);
  const [conversation, setConversation] = useState<ChatMessage[]>([]);
  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [agentsList, setAgentsList] = useState<{ id: string; name: string }[]>([]);
  const [agentUpdating, setAgentUpdating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [stageUpdating, setStageUpdating] = useState(false);
  const [botToggling, setBotToggling] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('site_visit_reminder');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachResult, setCoachResult] = useState<{
    buyer_intent: string;
    key_gap: string;
    closing_tips: string[];
    suggested_reply: string;
    source: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll chat to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation]);

  function parseChatHistoryRow(c: any): ChatMessage {
    let msgObj: any = {};
    try {
      msgObj = typeof c.message === 'string' ? JSON.parse(c.message) : (c.message || {});
    } catch {
      msgObj = { content: String(c.message || '') };
    }

    const isHumanMsg =
      msgObj?.type === 'human' ||
      msgObj?.role === 'user' ||
      msgObj?.sender_type === 'buyer';

    let rawContent =
      msgObj?.content ??
      msgObj?.data?.content ??
      msgObj?.text ??
      '';

    if (typeof rawContent === 'string' && rawContent.trim().startsWith('{')) {
      try {
        const inner = JSON.parse(rawContent);
        if (typeof inner?.reply === 'string' && inner.reply.trim()) {
          rawContent = inner.reply.trim();
        }
      } catch {}
    }

    return {
      role: isHumanMsg ? 'user' : 'assistant',
      content: String(rawContent || ''),
      sender_type: msgObj?.sender_type || (isHumanMsg ? 'buyer' : 'ai_bot'),
      timestamp: c.created_at || new Date().toISOString(),
    };
  }

  // Fetch lead data
  useEffect(() => {
    async function fetchLead() {
      const [leadRes, visitsRes] = await Promise.all([
        supabase
          .from('re_buyer_leads')
          .select('*, re_agents(name)')
          .eq('id', id)
          .single(),
        supabase
          .from('re_site_visits')
          .select('*, re_buyer_leads(name), re_properties(title), re_agents(name)')
          .eq('lead_id', id)
          .order('scheduled_at', { ascending: false }),
      ]);

      let loadedLead: Lead | null = null;
      if (leadRes.data) {
        const l = leadRes.data as Record<string, unknown>;
        loadedLead = {
          ...l,
          agent_name: (l.re_agents as Record<string, string> | null)?.name ?? undefined,
        } as Lead;
        setLead(loadedLead);
      }

      // Build all possible session_id keys (lead UUID + n8n's "client_id:wa_from" format)
      const sessionKeys: string[] = [id];
      if (loadedLead?.client_id && loadedLead?.phone) {
        const digits = loadedLead.phone.replace(/\D/g, '');
        sessionKeys.push(`${loadedLead.client_id}:${loadedLead.phone}`);
        if (digits) {
          sessionKeys.push(`${loadedLead.client_id}:${digits}`);
          sessionKeys.push(`${loadedLead.client_id}:+${digits}`);
        }
      }

      const { data: chatHistoryData } = await supabase
        .from('osmida_chat_history')
        .select('*')
        .in('session_id', Array.from(new Set(sessionKeys)))
        .order('created_at', { ascending: true });

      if (chatHistoryData && chatHistoryData.length > 0) {
        setConversation(chatHistoryData.map(parseChatHistoryRow).filter((m) => m.content.trim().length > 0));
      } else if (loadedLead?.client_id && loadedLead?.phone) {
        // Fallback: check osmida_message_log if chat_history is empty
        const digits = loadedLead.phone.replace(/\D/g, '');
        const { data: msgLogs } = await supabase
          .from('osmida_message_log')
          .select('direction, body, created_at')
          .eq('client_id', loadedLead.client_id)
          .in('phone', Array.from(new Set([loadedLead.phone, digits, `+${digits}`])))
          .order('created_at', { ascending: true });

        if (msgLogs && msgLogs.length > 0) {
          setConversation(
            msgLogs
              .filter((m: any) => m.body)
              .map((m: any) => ({
                role: m.direction === 'in' ? 'user' : 'assistant',
                content: m.body,
                sender_type: m.direction === 'in' ? 'buyer' : 'ai_bot',
                timestamp: m.created_at,
              }))
          );
        } else {
          setConversation([]);
        }
      }

      if (visitsRes.data) {
        setVisits(
          visitsRes.data.map((v: Record<string, unknown>) => ({
            ...v,
            lead_name: (v.re_buyer_leads as Record<string, string> | null)?.name ?? undefined,
            property_title: (v.re_properties as Record<string, string> | null)?.title ?? undefined,
            agent_name: (v.re_agents as Record<string, string> | null)?.name ?? undefined,
          })) as SiteVisit[]
        );
      }

      setLoading(false);
    }
    fetchLead();
  }, [id]);

  // Fetch active sales agents for Owner / Manager lead reassignment
  useEffect(() => {
    if (!lead?.client_id || userRole === 'agent') return;
    supabase
      .from('re_agents')
      .select('id, name')
      .eq('client_id', lead.client_id)
      .eq('active', true)
      .order('name')
      .then(({ data }) => {
        if (data) setAgentsList(data);
      });
  }, [lead?.client_id, userRole]);

  async function reassignAgent(newAgentId: string) {
    if (!lead) return;
    setAgentUpdating(true);
    setMessageError(null);
    const targetId = newAgentId || null;
    const { error } = await supabase
      .from('re_buyer_leads')
      .update({ agent_id: targetId })
      .eq('id', lead.id);

    if (error) {
      setMessageError(`Could not reassign agent: ${error.message}`);
    } else {
      const matched = agentsList.find((a) => a.id === targetId);
      setLead({ ...lead, agent_id: targetId, agent_name: matched?.name || undefined });
      await logAuditEvent({
        action: 'lead_reassigned',
        entityType: 'lead',
        entityId: lead.id,
        clientId: lead.client_id,
        metadata: { old_agent_id: lead.agent_id, new_agent_id: targetId },
      });
    }
    setAgentUpdating(false);
  }

  // Realtime subscription for incoming WhatsApp messages and status changes
  useEffect(() => {
    if (!id) return;
    const digits = lead?.phone ? lead.phone.replace(/\D/g, '') : '';
    const n8nSessionKey = lead?.client_id && digits ? `${lead.client_id}:${digits}` : null;

    let channel = supabase
      .channel(`lead-convo-live-${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'osmida_chat_history', filter: `session_id=eq.${id}` },
        (payload) => {
          if (payload.new) {
            const parsed = parseChatHistoryRow(payload.new);
            if (parsed.content.trim()) setConversation((prev) => [...prev, parsed]);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 're_buyer_leads', filter: `id=eq.${id}` },
        (payload) => {
          if (payload.new) {
            setLead((prev) => (prev ? { ...prev, ...(payload.new as any) } : (payload.new as any)));
          }
        }
      );

    if (n8nSessionKey) {
      channel = channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'osmida_chat_history', filter: `session_id=eq.${n8nSessionKey}` },
        (payload) => {
          if (payload.new) {
            const parsed = parseChatHistoryRow(payload.new);
            if (parsed.content.trim()) setConversation((prev) => [...prev, parsed]);
          }
        }
      );
    }

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, lead?.client_id, lead?.phone]);

  // Meta 24-Hour Customer Care Window calculation
  const metaWindow = useMemo(() => {
    if (!lead?.last_inbound_at) {
      return {
        isActive: false,
        hours: 0,
        minutes: 0,
        label: 'No customer inbound message on record',
      };
    }
    const lastInbound = new Date(lead.last_inbound_at);
    const diffMs = Date.now() - lastInbound.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const remainingMs = Math.max(0, 24 * 60 * 60 * 1000 - diffMs);
    const hours = Math.floor(remainingMs / (1000 * 60 * 60));
    const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
    const isActive = diffHours <= 24;

    return {
      isActive,
      hours,
      minutes,
      label: isActive
        ? `${hours}h ${minutes}m remaining for free-form messaging`
        : 'Expired (>24h since customer last messaged)',
    };
  }, [lead?.last_inbound_at]);

  async function updateStage(newStage: string) {
    if (!lead) return;
    const oldStage = lead.stage;
    setStageUpdating(true);
    await supabase
      .from('re_buyer_leads')
      .update({ stage: newStage })
      .eq('id', lead.id);
    setLead({ ...lead, stage: newStage as Lead['stage'] });
    setStageUpdating(false);

    await logAuditEvent({
      action: 'stage_updated',
      entityType: 'lead',
      entityId: lead.id,
      clientId: lead.client_id,
      metadata: { old_stage: oldStage, new_stage: newStage },
    });
  }

  async function toggleBot() {
    if (!lead) return;
    setBotToggling(true);
    setMessageError(null);
    const newPaused = !lead.bot_paused;
    const pausedUntil = newPaused
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    const { error } = await supabase
      .from('re_buyer_leads')
      .update({
        bot_paused: newPaused,
        bot_paused_until: pausedUntil,
        handoff_reason: newPaused ? 'Human agent took over from dashboard' : null,
        handoff_at: newPaused ? new Date().toISOString() : null,
      })
      .eq('id', lead.id);

    if (error) {
      setMessageError(`Could not ${newPaused ? 'pause' : 'resume'} AI bot: ${error.message}`);
    } else {
      setLead({ ...lead, bot_paused: newPaused });
      await logAuditEvent({
        action: newPaused ? 'bot_paused' : 'bot_resumed',
        entityType: 'lead',
        entityId: lead.id,
        clientId: lead.client_id,
        metadata: {
          reason: newPaused ? 'Manual human takeover' : 'Resumed AI bot',
          bot_paused_until: pausedUntil,
        },
      });
    }
    setBotToggling(false);
  }

  // Two-way messaging submission via backend API route
  async function handleSendMessage(e?: React.FormEvent, forceTemplateId?: string) {
    if (e) e.preventDefault();
    if (!lead) return;

    setMessageError(null);
    const isTemplateSubmission = !metaWindow.isActive || !!forceTemplateId;
    const templateToSend = forceTemplateId || selectedTemplateId;

    if (!isTemplateSubmission && !replyText.trim()) return;

    setSendingMessage(true);

    try {
      const res = await fetch('/api/whatsapp/send-message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({
          leadId: lead.id,
          message: isTemplateSubmission ? undefined : replyText.trim(),
          templateId: isTemplateSubmission ? templateToSend : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessageError(data.message || 'Failed to send WhatsApp message');
        setSendingMessage(false);
        return;
      }

      // Append new message to local state immediately
      if (data.entry) {
        setConversation((prev) => [...prev, data.entry]);
      }
      setReplyText('');
      setLead((prev) => (prev ? { ...prev, bot_paused: true } : prev));
    } catch (err: any) {
      setMessageError(err.message || 'Network error sending WhatsApp message');
    } finally {
      setSendingMessage(false);
    }
  }

  async function handleAnalyzeLead() {
    if (!lead || !session?.access_token) return;
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await fetch('/api/ai/lead-coach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ leadId: lead.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data.error || 'Could not analyze conversation');
      } else {
        setCoachResult(data);
      }
    } catch {
      setCoachError('Network error analyzing lead');
    } finally {
      setCoachLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-accent animate-spin" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="text-center py-20">
        <p className="text-text-muted">Lead not found</p>
        <button onClick={() => router.back()} className="text-accent text-sm mt-2 hover:underline">
          Go back
        </button>
      </div>
    );
  }

  const activeTemplate = APPROVED_TEMPLATES.find((t) => t.id === selectedTemplateId);
  const previewTemplateText = activeTemplate
    ? activeTemplate.text.replace('{name}', lead.name || 'there')
    : '';

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl">
      {/* Back button */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to leads
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
        {/* Left Column: Lead profile & Controls */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
            <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-text-primary truncate">{lead.name || 'Prospective Buyer'}</h2>
                <p className="text-xs text-text-muted">Registered {formatDate(lead.created_at)}</p>
              </div>
              <div className="flex gap-1.5 sm:gap-2 flex-wrap">
                {lead.lead_score && <Badge label={lead.lead_score} type="score" />}
                {lead.stage && <Badge label={lead.stage} type="stage" />}
              </div>
            </div>

            {/* Status Pills */}
            <div className="flex gap-2 mb-4 flex-wrap">
              {lead.bot_paused && (
                <span className="text-xs bg-warm/15 text-warm px-2 py-0.5 rounded-full border border-warm/30 font-medium">
                  Human Taking Over
                </span>
              )}
              {lead.opted_out && (
                <span className="text-xs bg-cold/15 text-cold px-2 py-0.5 rounded-full border border-cold/30 font-medium">
                  Opted Out
                </span>
              )}
            </div>

            {/* Details Grid */}
            <div className="space-y-3">
              <DetailRow
                icon={Phone}
                label="WhatsApp Phone"
                value={
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-xs">
                      {phoneRevealed ? lead.phone || '—' : maskPhone(lead.phone)}
                    </span>
                    <button
                      onClick={() => setPhoneRevealed(!phoneRevealed)}
                      className="text-text-muted hover:text-accent cursor-pointer"
                    >
                      {phoneRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </span>
                }
              />
              <DetailRow icon={Mail} label="Email" value={lead.email || '—'} />
              <DetailRow icon={MapPin} label="Preferred Locations" value={lead.preferred_areas?.join(', ') || '—'} />
              <DetailRow icon={IndianRupee} label="Budget Range" value={formatBudgetRange(lead.budget_min, lead.budget_max)} />
              <DetailRow icon={User} label="Property Type" value={lead.property_type_interest || '—'} />
              <DetailRow icon={Calendar} label="Target Purchase" value={capitalizeFirst(lead.timeline)} />

              <div className="pt-3 border-t border-border space-y-2">
                <p className="text-xs text-text-muted">
                  <span className="font-medium text-text-secondary">Purpose:</span> {capitalizeFirst(lead.purpose)}
                </p>
                <p className="text-xs text-text-muted">
                  <span className="font-medium text-text-secondary">Assigned Agent:</span> {lead.agent_name || 'Unassigned'}
                </p>
                <p className="text-xs text-text-muted">
                  <span className="font-medium text-text-secondary">Last Customer Message:</span> {formatDateTime(lead.last_inbound_at)}
                </p>
              </div>
            </div>

            {/* Update Stage Selector */}
            <div className="mt-4 pt-4 border-t border-border">
              <label className="text-xs text-text-muted block mb-1 font-semibold uppercase tracking-wider">Update Pipeline Stage</label>
              <select
                value={lead.stage || ''}
                onChange={(e) => updateStage(e.target.value)}
                disabled={stageUpdating}
                className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent disabled:opacity-50 cursor-pointer"
              >
                <option value="new">New Lead</option>
                <option value="qualifying">Qualifying / In Discussion</option>
                <option value="visit_booked">Site Visit Booked</option>
                <option value="won">Deal Won / Advance Paid</option>
                <option value="lost">Lost / Unresponsive</option>
              </select>
            </div>

            {/* Reassign Sales Agent (Owner / Manager / Admin) */}
            {userRole !== 'agent' && (
              <div className="mt-4 pt-4 border-t border-border">
                <label className="text-xs text-text-muted block mb-1 font-semibold uppercase tracking-wider">Assigned Sales Agent</label>
                <select
                  value={lead.agent_id || ''}
                  onChange={(e) => reassignAgent(e.target.value)}
                  disabled={agentUpdating}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent disabled:opacity-50 cursor-pointer"
                >
                  <option value="">Unassigned (Auto Round-Robin)</option>
                  {agentsList.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* AI Bot Takeover Control */}
            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-text-muted font-semibold uppercase tracking-wider">Osmida AI WhatsApp Bot</span>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${lead.bot_paused ? 'bg-warm/15 text-warm border border-warm/30' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'}`}>
                  {lead.bot_paused ? 'Paused (Human Control)' : 'Active (Auto Replies)'}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleBot}
                disabled={botToggling}
                className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${lead.bot_paused
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30'
                    : 'bg-warm/15 hover:bg-warm/25 text-warm border border-warm/30'
                  }`}
              >
                {botToggling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : lead.bot_paused ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Resume Osmida AI Bot
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Take Over from Bot (Pause AI)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* AI Deal Closer Coach */}
          <div className="bg-card border border-accent/30 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-text-primary flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-accent" />
                  AI Deal Closer Coach
                </h3>
                <p className="text-[11px] text-text-muted">Analyze chat & get tailored tips to close faster</p>
              </div>
              <button
                type="button"
                onClick={handleAnalyzeLead}
                disabled={coachLoading}
                className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
              >
                {coachLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{coachResult ? 'Re-Analyze' : 'Analyze Chat'}</span>
              </button>
            </div>

            {coachError && (
              <p className="text-xs text-hot">{coachError}</p>
            )}

            {coachResult && (
              <div className="space-y-3 pt-1">
                <div className="p-2.5 rounded-lg bg-secondary border border-border space-y-1.5 text-xs">
                  <p className="text-text-secondary">
                    <span className="font-semibold text-text-primary">Buyer Intent:</span> {coachResult.buyer_intent}
                  </p>
                  <p className="text-text-secondary">
                    <span className="font-semibold text-warm">Key Gap:</span> {coachResult.key_gap}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                    Closing Tips
                  </p>
                  <ul className="space-y-1.5 text-xs text-text-secondary">
                    {coachResult.closing_tips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-accent/15 text-accent text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {coachResult.suggested_reply && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-emerald-400">Suggested WhatsApp Reply</span>
                      <button
                        type="button"
                        onClick={() => setReplyText(coachResult.suggested_reply)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        Use Reply
                      </button>
                    </div>
                    <p className="text-xs text-text-primary leading-relaxed">{coachResult.suggested_reply}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Site Visits Section */}
          {visits.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 sm:p-5">
              <h3 className="text-xs sm:text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-accent" />
                Scheduled Site Visits ({visits.length})
              </h3>
              <div className="space-y-2">
                {visits.map((v) => (
                  <div key={v.id} className="p-3 bg-secondary rounded-lg border border-border">
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className="text-xs text-text-primary font-bold truncate">
                        {v.property_title || 'Venture Visit'}
                      </span>
                      <Badge label={v.status} type="visit" />
                    </div>
                    <p className="text-xs text-text-muted">{formatDateTime(v.scheduled_at)}</p>
                    {v.agent_name && (
                      <p className="text-xs text-accent mt-0.5">Assigned Agent: {v.agent_name}</p>
                    )}
                    {v.notes && (
                      <p className="text-xs text-text-secondary mt-1 italic">&quot;{v.notes}&quot;</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Two-Way WhatsApp Messaging Console */}
        <div className="lg:col-span-3">
          <div className="bg-card border border-border rounded-xl p-4 sm:p-5 h-full flex flex-col min-h-[580px]">
            {/* Header with Realtime status */}
            <div className="flex items-center justify-between border-b border-border pb-3 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-text-primary">
                  WhatsApp Conversation Console
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live WebSocket Active
              </div>
            </div>

            {/* ======================================================== */}
            {/* META 24-HOUR CUSTOMER CARE WINDOW WATCHER (ENTERPRISE) */}
            {/* ======================================================== */}
            <div
              className={`p-3 rounded-xl border mb-3 flex items-start gap-3 transition-all ${metaWindow.isActive
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-accent/10 border-accent/30 text-accent'
                }`}
            >
              {metaWindow.isActive ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              )}
              <div className="flex-1 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold uppercase tracking-wider text-[11px]">
                    {metaWindow.isActive
                      ? 'Meta WhatsApp 24-Hour Service Window Active'
                      : 'Meta 24-Hour Care Window Expired'}
                  </span>
                  <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-black/25">
                    {metaWindow.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary leading-relaxed">
                  {metaWindow.isActive
                    ? 'You can send direct free-form messages to this buyer. Meta will deliver them instantly.'
                    : 'Customer last messaged more than 24 hours ago. Meta blocks free-form text to prevent spam. You must choose an approved WhatsApp template below to re-engage.'}
                </p>
              </div>
            </div>

            {/* Error banner if send failed */}
            {messageError && (
              <div className="p-2.5 rounded-lg bg-hot/10 border border-hot/30 text-hot text-xs mb-3 flex items-center justify-between">
                <span>{messageError}</span>
                <button onClick={() => setMessageError(null)} className="font-bold ml-2">✕</button>
              </div>
            )}

            {/* Chat Transcript Area */}
            {conversation.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-text-muted text-sm py-12">
                <MessageSquare className="w-8 h-8 opacity-30 mb-2" />
                <p>No chat messages on record for this lead</p>
                <p className="text-xs text-text-muted mt-1">Incoming WhatsApp messages will appear here in real-time.</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3 max-h-[380px] sm:max-h-[460px] pr-2 mb-3">
                {conversation.map((msg, i) => {
                  const isUser = msg.role === 'user';
                  const isHuman = msg.sender_type === 'human_agent';

                  return (
                    <div
                      key={i}
                      className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[10px] text-text-muted px-1">
                        {isUser ? (
                          <>
                            <User className="w-3 h-3 text-text-secondary" />
                            <span className="font-semibold text-text-secondary">{lead.name || 'Buyer'}</span>
                          </>
                        ) : isHuman ? (
                          <>
                            <UserCheck className="w-3 h-3 text-accent" />
                            <span className="font-semibold text-accent">Sales Representative (Dashboard)</span>
                          </>
                        ) : (
                          <>
                            <Bot className="w-3 h-3 text-emerald-400" />
                            <span className="font-semibold text-emerald-400">Osmida AI Bot</span>
                          </>
                        )}
                        {msg.timestamp && (
                          <span className="text-[9px] text-text-muted font-mono">
                            • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>

                      <div
                        className={`max-w-[85%] sm:max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${isUser
                          ? 'bg-secondary text-text-primary rounded-bl-sm border border-border'
                          : isHuman
                            ? 'bg-accent/15 text-text-primary rounded-br-sm border border-accent/30'
                            : 'bg-emerald-500/15 text-text-primary rounded-br-sm border border-emerald-500/30'
                          }`}
                      >
                        {msg.template_name && (
                          <div className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-accent bg-accent/10 px-2 py-0.5 rounded inline-block border border-accent/25">
                            Approved Meta Template
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

            {/* ======================================================== */}
            {/* MESSAGING CONTROLS: FREE-FORM VS TEMPLATE SELECTOR       */}
            {/* ======================================================== */}
            <div className="mt-auto pt-3 border-t border-border space-y-3">
              {metaWindow.isActive ? (
                /* Free-form text input active */
                <form onSubmit={(e) => handleSendMessage(e)} className="flex gap-2">
                  <input
                    type="text"
                    placeholder={
                      lead.bot_paused
                        ? "Type direct WhatsApp reply as human agent..."
                        : "Type reply (sending automatically pauses AI bot)..."
                    }
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="flex-1 bg-secondary border border-border rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={sendingMessage || !replyText.trim()}
                    className="bg-accent hover:bg-accent/90 disabled:opacity-40 text-white px-4 py-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-md shadow-accent/20"
                  >
                    {sendingMessage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send WhatsApp</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* Meta Window Expired: Approved Template Selector */
                <div className="space-y-2.5 bg-secondary/80 border border-border rounded-xl p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-text-primary uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-accent" />
                      Select Approved Meta Re-Engagement Template:
                    </span>
                    <span className="text-[10px] text-accent font-semibold">100% Meta Compliant</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {APPROVED_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`p-2.5 rounded-lg text-left text-xs border transition-all cursor-pointer ${selectedTemplateId === tpl.id
                          ? 'bg-accent/15 border-accent text-accent font-bold shadow-sm'
                          : 'bg-card border-border text-text-secondary hover:border-accent/40 hover:text-text-primary'
                          }`}
                      >
                        <div className="font-semibold text-xs truncate">{tpl.title}</div>
                        <div className="text-[10px] text-text-muted mt-0.5 uppercase">{tpl.category}</div>
                      </button>
                    ))}
                  </div>

                  {/* Template Preview */}
                  <div className="p-2.5 rounded-lg bg-card border border-border text-xs text-text-secondary italic">
                    <span className="font-semibold text-text-primary not-italic block mb-0.5">Template Preview:</span>
                    &quot;{previewTemplateText}&quot;
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSendMessage(undefined, selectedTemplateId)}
                    disabled={sendingMessage}
                    className="w-full bg-accent hover:bg-accent/90 disabled:opacity-40 text-white py-2.5 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-accent/20"
                  >
                    {sendingMessage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Approved WhatsApp Template to {lead.name || 'Customer'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 text-text-muted mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] text-text-muted uppercase tracking-wider">{label}</p>
        <p className="text-sm text-text-primary truncate">{value}</p>
      </div>
    </div>
  );
}
