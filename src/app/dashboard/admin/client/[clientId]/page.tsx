'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import MetricCard from '@/components/MetricCard';
import Badge from '@/components/Badge';
import { maskPhone, formatBudgetRange, timeAgo, formatDateTime } from '@/lib/format';
import {
  ArrowLeft, Users, Flame, Trophy, CalendarCheck, Loader2,
  UserCheck, Building, MapPin, Clock, Pencil, Trash2, X, Check, KeyRound, Power, Eye, Plus,
} from 'lucide-react';

interface ClientData {
  client: {
    id: string;
    name: string;
    city: string | null;
    active: boolean;
    ai_bot_active?: boolean;
    created_at: string;
    whatsapp_phone_number_id: string;
    escalation_phone?: string | null;
    plan_name?: string | null;
    monthly_fee?: number | null;
    billing_status?: string | null;
    renewal_date?: string | null;
    has_waba_token?: boolean;
    has_openai_key?: boolean;
  };
  leads: Array<{
    id: string; name: string | null; phone: string | null; email: string | null;
    lead_score: string | null; source: string | null; stage: string | null;
    created_at: string; property_type_interest: string | null;
    preferred_areas: string[] | null; budget_min: number | null; budget_max: number | null;
    purpose: string | null; timeline: string | null; bot_paused: boolean; opted_out: boolean;
    agent_name: string | null;
  }>;
  agents: Array<{ id: string; name: string; phone?: string | null; whatsapp_number?: string | null; agency_name?: string | null; city?: string | null }>;
  properties: Array<{ id: string; title: string; area: string | null; bhk_config: string | null; property_type?: string | null; status?: string | null }>;
  visits: Array<{
    id: string; scheduled_at: string; status: string; notes: string | null;
    feedback: string | null; lead_name: string; property_title: string | null; agent_name: string | null;
  }>;
  users: Array<{
    user_id: string;
    role: string;
    agent_id?: string | null;
    property_id?: string | null;
    name?: string | null;
    email?: string | null;
    property_title?: string | null;
  }>;
  stats: { totalLeads: number; hotLeads: number; warmLeads: number; wonLeads: number; scheduledVisits: number; completedVisits: number };
}

export default function AdminClientView() {
  const { clientId } = useParams<{ clientId: string }>();
  const { isAdmin, session, impersonateClient } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'leads' | 'visits' | 'setup'>('leads');

  // Edit/Delete states 
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editEscalationPhone, setEditEscalationPhone] = useState('');
  const [editWabaToken, setEditWabaToken] = useState('');
  const [editOpenaiKey, setEditOpenaiKey] = useState('');
  const [editPlanName, setEditPlanName] = useState('growth');
  const [editMonthlyFee, setEditMonthlyFee] = useState('');
  const [editBillingStatus, setEditBillingStatus] = useState('active');
  const [newPassword, setNewPassword] = useState('');
  const [testingWa, setTestingWa] = useState(false);

  // Add User Modal (Owner / Manager / Agent)
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserRole, setNewUserRole] = useState<'owner' | 'manager' | 'agent'>('agent');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPropertyId, setNewUserPropertyId] = useState('');

  // Quick Add Property Modal
  const [showAddPropModal, setShowAddPropModal] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propType, setPropType] = useState('plot');
  const [propArea, setPropArea] = useState('');
  const [propConfig, setPropConfig] = useState('');
  const [propPriceMin, setPropPriceMin] = useState('');
  const [propPriceMax, setPropPriceMax] = useState('');
  const [propPhotos, setPropPhotos] = useState('');
  const [propBrochure, setPropBrochure] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Edit Agent Modal
  const [editingAgent, setEditingAgent] = useState<ClientData['agents'][number] | null>(null);
  const [editAgentName, setEditAgentName] = useState('');
  const [editAgentPhone, setEditAgentPhone] = useState('');
  const [editAgentWhatsapp, setEditAgentWhatsapp] = useState('');
  const [editAgentCity, setEditAgentCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session?.access_token) return;
    try {
      const res = await fetch(`/api/admin/client-data/${clientId}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const json = await res.json();
      if (res.ok) setData(json);
    } catch {}
    setLoading(false);
  }, [clientId, session?.access_token]);

  useEffect(() => {
    if (isAdmin) fetchData();
  }, [isAdmin, fetchData]);

  if (!isAdmin) {
    return <div className="py-20 text-center text-text-muted">Admin access required</div>;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-accent animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-text-muted">Client not found</p>
        <button onClick={() => router.back()} className="text-accent text-sm mt-2 hover:underline">Go back</button>
      </div>
    );
  }

  const { client, leads, agents, properties, visits, users, stats } = data;

  function openEditModal() {
    setEditName(client.name);
    setEditCity(client.city || '');
    setEditWhatsapp(client.whatsapp_phone_number_id || '');
    setEditEscalationPhone(client.escalation_phone || '');
    setEditWabaToken('');
    setEditOpenaiKey('');
    setEditPlanName(client.plan_name || 'growth');
    setEditMonthlyFee(String(client.monthly_fee ?? 0));
    setEditBillingStatus(client.billing_status || 'active');
    setNewPassword('');
    setActionMsg(null);
    setShowEditModal(true);
  }

  async function handleSaveEdit() {
    setSaving(true);
    setActionMsg(null);
    try {
      const body: Record<string, unknown> = {
        name: editName,
        city: editCity,
        whatsapp_phone_number_id: editWhatsapp,
        escalation_phone: editEscalationPhone,
        plan_name: editPlanName,
        monthly_fee: Number(editMonthlyFee) || 0,
        billing_status: editBillingStatus,
      };
      if (editWabaToken.trim()) body.waba_access_token = editWabaToken.trim();
      if (editOpenaiKey.trim()) body.openai_api_key = editOpenaiKey.trim();
      if (newPassword.trim()) body.newPassword = newPassword.trim();
      const res = await fetch(`/api/admin/manage-client/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setActionMsg({ type: 'success', text: 'Client updated successfully' });
      setShowEditModal(false);
      fetchData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update' });
    }
    setSaving(false);
  }

  async function handleToggleActive() {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/manage-client/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ active: !client.active }),
      });
      if (!res.ok) throw new Error('Failed');
      setActionMsg({ type: 'success', text: client.active ? 'Client deactivated' : 'Client activated' });
      fetchData();
    } catch {
      setActionMsg({ type: 'error', text: 'Failed to toggle status' });
    }
    setSaving(false);
  }

  async function handleTestWhatsapp() {
    setTestingWa(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/admin/manage-client/${clientId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: 'test_whatsapp' }),
      });
      const json = await res.json();
      if (!res.ok || !json.connected) {
        setActionMsg({ type: 'error', text: json.error || 'WhatsApp connection test failed' });
      } else {
        setActionMsg({
          type: 'success',
          text: `WhatsApp Connected: ${json.verified_name || 'Verified'} (${json.display_phone_number || client.whatsapp_phone_number_id}) • Quality: ${json.quality_rating || 'GREEN'}`,
        });
      }
    } catch {
      setActionMsg({ type: 'error', text: 'Network error testing WhatsApp connection' });
    }
    setTestingWa(false);
  }

  async function impersonateAndGo(path: string) {
    await impersonateClient({
      id: client.id,
      name: client.name,
      city: client.city,
      active: client.active,
      created_at: client.created_at,
    });
    router.push(path);
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/client/team?clientId=${clientId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          role: newUserRole,
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          phone: newUserPhone || undefined,
          propertyId: newUserPropertyId || undefined,
          city: client.city || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add user');
      setActionMsg({ type: 'success', text: `Added ${newUserRole}: ${newUserName}` });
      setShowAddUserModal(false);
      setNewUserName(''); setNewUserEmail(''); setNewUserPassword(''); setNewUserPhone(''); setNewUserPropertyId('');
      fetchData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to add user' });
    }
    setSaving(false);
  }

  async function handleResetUserPassword(targetUserId: string, label: string) {
    const pw = window.prompt(`Enter new password for ${label} (min 6 chars):`);
    if (!pw || pw.trim().length < 6) return;
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/admin/manage-client/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ targetUserId, newPassword: pw.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to reset password');
      setActionMsg({ type: 'success', text: `Password updated for ${label}` });
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Password reset failed' });
    }
    setSaving(false);
  }

  async function handleRemoveUser(userId: string, agentId: string | null | undefined, label: string) {
    if (!window.confirm(`Remove ${label} from ${client.name}?`)) return;
    setSaving(true);
    setActionMsg(null);
    try {
      const params = new URLSearchParams({ clientId, userId });
      if (agentId) params.set('agentId', agentId);
      const res = await fetch(`/api/client/team?${params.toString()}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to remove user');
      setActionMsg({ type: 'success', text: json.message || `Removed ${label}` });
      fetchData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to remove user' });
    }
    setSaving(false);
  }

  async function handleAddProperty(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/client/properties?clientId=${clientId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          title: propTitle,
          property_type: propType,
          area: propArea,
          city: client.city || undefined,
          bhk_config: propConfig || undefined,
          price_min: propPriceMin ? Number(propPriceMin) : undefined,
          price_max: propPriceMax ? Number(propPriceMax) : undefined,
          photo_urls: propPhotos.split(/[\n,]/).map((u) => u.trim()).filter(Boolean),
          brochure_url: propBrochure.trim() || undefined,
          status: 'available',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add property');
      setActionMsg({ type: 'success', text: `Added venture: ${propTitle}` });
      setShowAddPropModal(false);
      setPropTitle(''); setPropArea(''); setPropConfig(''); setPropPriceMin(''); setPropPriceMax(''); setPropPhotos(''); setPropBrochure('');
      fetchData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to add property' });
    }
    setSaving(false);
  }

  async function handleSaveEditAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAgent) return;
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/client/team?clientId=${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({
          action: 'update_agent',
          agentId: editingAgent.id,
          name: editAgentName,
          phone: editAgentPhone,
          whatsappNumber: editAgentWhatsapp,
          city: editAgentCity,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update agent');
      setActionMsg({ type: 'success', text: `Updated agent: ${editAgentName}` });
      setEditingAgent(null);
      fetchData();
    } catch (err) {
      setActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update agent' });
    }
    setSaving(false);
  }

  async function handleTogglePropStatus(propId: string, currentStatus: string | null | undefined) {
    const order = ['available', 'few_units_left', 'sold_out'];
    const next = order[(order.indexOf(currentStatus || 'available') + 1) % order.length];
    const res = await fetch(`/api/client/properties?clientId=${clientId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ id: propId, status: next }),
    });
    if (res.ok) fetchData();
  }

  async function handleDeleteProp(propId: string, title: string) {
    if (!window.confirm(`Delete venture "${title}"?`)) return;
    const res = await fetch(`/api/client/properties?id=${propId}&clientId=${clientId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    if (res.ok) {
      setActionMsg({ type: 'success', text: `Deleted ${title}` });
      fetchData();
    }
  }

  async function handleDelete() {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/manage-client/${clientId}?hard=true`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error('Failed');
      router.push('/dashboard/admin');
    } catch {
      setActionMsg({ type: 'error', text: 'Failed to delete client' });
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <button onClick={() => router.push('/dashboard/admin')}
            className="flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors mb-2">
            <ArrowLeft className="w-4 h-4" /> Back to Admin
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary">{client.name}</h1>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {client.city && <span className="text-sm text-text-muted flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{client.city}</span>}
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${client.active ? 'bg-success/15 text-success' : 'bg-cold/15 text-cold'}`}>
              {client.active ? 'Active' : 'Inactive'}
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${client.has_waba_token ? 'bg-success/15 text-success' : 'bg-warm/15 text-warm'}`}>
              {client.has_waba_token ? 'WABA Token: Configured' : 'WABA Token: Missing'}
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${client.has_openai_key ? 'bg-accent/15 text-accent' : 'bg-secondary text-text-muted'}`}>
              {client.has_openai_key ? 'OpenAI Key: Configured' : 'OpenAI Key: Default'}
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
              client.billing_status === 'overdue' ? 'bg-hot/15 text-hot' : client.billing_status === 'trial' ? 'bg-warm/15 text-warm' : 'bg-success/15 text-success'
            }`}>
              {client.plan_name || 'growth'} • ₹{(client.monthly_fee ?? 0).toLocaleString('en-IN')}/mo ({client.billing_status || 'active'})
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-4 sm:mt-0 flex-wrap">
          <button
            onClick={handleTestWhatsapp}
            disabled={testingWa}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-semibold hover:bg-emerald-500/25 transition-colors cursor-pointer disabled:opacity-50"
          >
            {testingWa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>Test WhatsApp</span>
          </button>
          <button
            onClick={async () => {
              await impersonateClient({
                id: client.id,
                name: client.name,
                city: client.city,
                active: client.active,
                created_at: client.created_at,
              });
              router.push('/dashboard');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-accent hover:bg-accent/90 text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-accent/20 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Impersonate Dashboard</span>
          </button>
          <button onClick={openEditModal}
            className="flex items-center gap-1.5 px-3 py-2 bg-accent/10 text-accent rounded-lg text-xs font-medium hover:bg-accent/20 transition-colors cursor-pointer">
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
          <button onClick={handleToggleActive} disabled={saving}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              client.active ? 'bg-warm/10 text-warm hover:bg-warm/20' : 'bg-success/10 text-success hover:bg-success/20'
            }`}>
            <Power className="w-3.5 h-3.5" /> {client.active ? 'Deactivate' : 'Activate'}
          </button>
          <button onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-hot/10 text-hot rounded-lg text-xs font-medium hover:bg-hot/20 transition-colors">
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      {/* Action messages */}
      {actionMsg && (
        <div className={`flex items-center gap-2 text-sm px-4 py-2.5 rounded-lg ${
          actionMsg.type === 'success' ? 'bg-success/10 text-success' : 'bg-hot/10 text-hot'
        }`}>
          {actionMsg.type === 'success' ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
          {actionMsg.text}
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="bg-hot/5 border border-hot/20 rounded-xl p-5">
          <p className="text-sm text-text-primary font-medium">Are you sure you want to permanently delete "{client.name}"?</p>
          <p className="text-xs text-text-muted mt-1">This will remove the company, their login accounts, agents, and properties. Leads and conversations will remain orphaned.</p>
          <div className="flex gap-3 mt-4">
            <button onClick={handleDelete} disabled={saving}
              className="px-4 py-2 bg-hot text-white rounded-lg text-sm font-medium hover:bg-hot/90 disabled:opacity-50">
              {saving ? 'Deleting...' : 'Yes, Delete Permanently'}
            </button>
            <button onClick={() => setShowDeleteConfirm(false)}
              className="px-4 py-2 bg-card border border-border rounded-lg text-sm text-text-secondary hover:text-text-primary">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center px-4" onClick={() => setShowEditModal(false)}>
          <div className="bg-card border border-border rounded-xl p-6 w-full max-w-lg space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text-primary">Edit Client</h3>
              <button onClick={() => setShowEditModal(false)} className="text-text-muted hover:text-text-primary"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Company Name</label>
                <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">City</label>
                <input type="text" value={editCity} onChange={(e) => setEditCity(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">WhatsApp Phone Number ID</label>
                <input type="text" value={editWhatsapp} onChange={(e) => setEditWhatsapp(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Escalation / Owner Alert Phone</label>
                <input type="text" value={editEscalationPhone} onChange={(e) => setEditEscalationPhone(e.target.value)} placeholder="e.g. 919876543210"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Rotate WABA Access Token <span className="text-text-muted">(leave blank to keep)</span></label>
                <input type="password" value={editWabaToken} onChange={(e) => setEditWabaToken(e.target.value)} placeholder="EAAG... (write-only vault)"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Rotate OpenAI API Key <span className="text-text-muted">(leave blank to keep)</span></label>
                <input type="password" value={editOpenaiKey} onChange={(e) => setEditOpenaiKey(e.target.value)} placeholder="sk-... (write-only vault)"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-text-muted mb-1">Plan</label>
                  <select value={editPlanName} onChange={(e) => setEditPlanName(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-2 py-2 text-xs text-text-primary">
                    <option value="starter">Starter</option>
                    <option value="growth">Growth</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Fee (₹/mo)</label>
                  <input type="number" value={editMonthlyFee} onChange={(e) => setEditMonthlyFee(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-2 py-2 text-xs text-text-primary" />
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Billing</label>
                  <select value={editBillingStatus} onChange={(e) => setEditBillingStatus(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-2 py-2 text-xs text-text-primary">
                    <option value="trial">Trial</option>
                    <option value="active">Active</option>
                    <option value="overdue">Overdue</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1 flex items-center gap-1">
                  <KeyRound className="w-3 h-3" /> Reset Password <span className="text-text-muted">(leave blank to keep current)</span>
                </label>
                <input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 6 chars)"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent font-mono" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSaveEdit} disabled={saving}
                className="flex-1 bg-accent hover:bg-accent/90 text-white py-2.5 rounded-lg text-sm font-medium disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button onClick={() => setShowEditModal(false)}
                className="px-4 py-2.5 bg-secondary border border-border rounded-lg text-sm text-text-secondary hover:text-text-primary">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard label="Total Leads" value={stats.totalLeads} icon={Users} />
        <MetricCard label="Hot Leads" value={stats.hotLeads} icon={Flame} iconColor="text-hot" />
        <MetricCard label="Warm Leads" value={stats.warmLeads} icon={Flame} iconColor="text-warm" />
        <MetricCard label="Won Deals" value={stats.wonLeads} icon={Trophy} iconColor="text-success" />
        <MetricCard label="Scheduled Visits" value={stats.scheduledVisits} icon={CalendarCheck} iconColor="text-accent" />
        <MetricCard label="Completed Visits" value={stats.completedVisits} icon={CalendarCheck} iconColor="text-success" />
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 bg-secondary p-1 rounded-lg w-fit">
        {(['leads', 'visits', 'setup'] as const).map((t) => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${
              activeTab === t ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
            }`}>
            {t === 'setup' ? 'Team, Roles & Properties' : t}
          </button>
        ))}
      </div>

      {/* ========== LEADS TAB ========== */}
      {activeTab === 'leads' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-text-primary">{leads.length} Leads</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Phone</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden md:table-cell">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden lg:table-cell">Budget</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Score</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden sm:table-cell">Source</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Stage</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden lg:table-cell">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden xl:table-cell">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leads.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-text-muted">No leads yet</td></tr>
                ) : leads.map((l) => (
                  <tr key={l.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-text-primary">
                      {l.name || 'Unknown'}
                      {l.bot_paused && <span className="ml-1.5 text-[10px] bg-warm/15 text-warm px-1.5 py-0.5 rounded">Human</span>}
                      {l.opted_out && <span className="ml-1.5 text-[10px] bg-cold/15 text-cold px-1.5 py-0.5 rounded">Unsub</span>}
                    </td>
                    <td className="px-4 py-3 text-text-secondary font-mono text-xs">{maskPhone(l.phone)}</td>
                    <td className="px-4 py-3 text-text-secondary hidden md:table-cell">{l.property_type_interest || '—'}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs hidden lg:table-cell">{formatBudgetRange(l.budget_min, l.budget_max)}</td>
                    <td className="px-4 py-3">{l.lead_score ? <Badge label={l.lead_score} type="score" /> : '—'}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs capitalize hidden sm:table-cell">{l.source?.replace(/_/g, ' ') || '—'}</td>
                    <td className="px-4 py-3">{l.stage ? <Badge label={l.stage} type="stage" /> : '—'}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs hidden lg:table-cell">{l.agent_name || '—'}</td>
                    <td className="px-4 py-3 text-text-muted text-xs hidden xl:table-cell">{timeAgo(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========== VISITS TAB ========== */}
      {activeTab === 'visits' && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-text-primary">{visits.length} Site Visits</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Buyer</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden md:table-cell">Property</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden sm:table-cell">Agent</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-text-muted uppercase hidden lg:table-cell">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visits.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-text-muted">No site visits yet</td></tr>
                ) : visits.map((v) => (
                  <tr key={v.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-4 py-3 text-text-primary text-xs whitespace-nowrap">{formatDateTime(v.scheduled_at)}</td>
                    <td className="px-4 py-3 text-text-primary font-medium">{v.lead_name}</td>
                    <td className="px-4 py-3 text-text-secondary hidden md:table-cell">{v.property_title || '—'}</td>
                    <td className="px-4 py-3 text-text-secondary hidden sm:table-cell">{v.agent_name || '—'}</td>
                    <td className="px-4 py-3"><Badge label={v.status} type="visit" /></td>
                    <td className="px-4 py-3 text-text-muted text-xs hidden lg:table-cell max-w-[200px] truncate">{v.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========== TEAM, ROLES & PROPERTIES TAB ========== */}
      {activeTab === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Portal Users (Owners, Project Managers, Sales Agents) */}
          <div className="bg-card border border-border rounded-xl p-5 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                  <Users className="w-4 h-4 text-accent" />
                  Portal Users — Owners, Project Managers &amp; Sales Agents ({users.length})
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Add staff, reset passwords, or offboard any role for {client.name}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add User</span>
                </button>
                <button
                  type="button"
                  onClick={() => impersonateAndGo('/dashboard/settings')}
                  className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  Open Workspace Settings →
                </button>
              </div>
            </div>
            {users.length === 0 ? (
              <p className="text-xs text-text-muted py-4 text-center">No portal users mapped</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {users.map((u) => {
                  const displayLabel = u.name || u.email || u.user_id;
                  return (
                    <div key={u.user_id} className="flex items-center justify-between p-3 bg-secondary rounded-lg border border-border gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-text-primary truncate">
                            {u.name || u.email || 'Portal User'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.role === 'owner'
                              ? 'bg-accent/15 text-accent'
                              : u.role === 'manager'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-card text-text-secondary border border-border'
                          }`}>
                            {u.role === 'manager' ? 'Project Manager' : u.role}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted truncate mt-0.5">
                          {u.email || u.user_id}
                          {u.property_title ? ` • Venture: ${u.property_title}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResetUserPassword(u.user_id, displayLabel)}
                          className="p-1.5 rounded-lg text-text-muted hover:text-accent hover:bg-accent/10 cursor-pointer"
                          title={`Reset password for ${displayLabel}`}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveUser(u.user_id, u.agent_id, displayLabel)}
                          className="p-1.5 rounded-lg text-text-muted hover:text-hot hover:bg-hot/10 cursor-pointer"
                          title={`Remove ${displayLabel}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Agents */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4">
              <UserCheck className="w-4 h-4 text-accent" />
              Sales Agents ({agents.length})
            </h3>
            <p className="text-xs text-text-muted mb-3">
              These are {client.name}'s sales team members. Leads get assigned to agents for follow-up after the AI chatbot qualifies them.
            </p>
            {agents.length === 0 ? (
              <p className="text-xs text-text-muted py-4 text-center">No agents configured</p>
            ) : (
              <div className="space-y-2">
                {agents.map((a) => {
                  const agentLeads = leads.filter(l => l.agent_name === a.name).length;
                  const agentHot = leads.filter(l => l.agent_name === a.name && l.lead_score === 'hot').length;
                  return (
                    <div key={a.id} className="flex items-center justify-between p-3 bg-secondary rounded-lg gap-2">
                      <div className="min-w-0">
                        <span className="text-sm text-text-primary font-medium block truncate">{a.name}</span>
                        <span className="text-[11px] text-text-muted">{a.phone || 'No phone'} {a.whatsapp_number ? `• WA: ${a.whatsapp_number}` : ''}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs shrink-0">
                        <span className="text-text-muted">{agentLeads} leads</span>
                        {agentHot > 0 && <span className="text-hot font-medium">{agentHot} hot</span>}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAgent(a);
                            setEditAgentName(a.name || '');
                            setEditAgentPhone(a.phone || '');
                            setEditAgentWhatsapp(a.whatsapp_number || '');
                            setEditAgentCity(a.city || '');
                          }}
                          className="p-1.5 rounded-lg text-text-muted hover:text-accent hover:bg-accent/10 cursor-pointer"
                          title="Edit agent phone & WhatsApp"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Properties */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <Building className="w-4 h-4 text-accent" />
                Properties ({properties.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPropModal(true)}
                className="px-2.5 py-1 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Property</span>
              </button>
            </div>
            <p className="text-xs text-text-muted mb-3">
              Toggle availability status or add/remove ventures directly. For photos &amp; brochures, click Open Workspace Settings.
            </p>
            {properties.length === 0 ? (
              <p className="text-xs text-text-muted py-4 text-center">No properties configured</p>
            ) : (
              <div className="space-y-2">
                {properties.map((p) => {
                  const propVisits = visits.filter(v => v.property_title === p.title).length;
                  return (
                    <div key={p.id} className="p-3 bg-secondary rounded-lg border border-border">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-text-primary font-medium truncate">{p.title}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTogglePropStatus(p.id, p.status)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer ${
                              p.status === 'sold_out'
                                ? 'bg-hot/15 text-hot'
                                : p.status === 'few_units_left'
                                ? 'bg-warm/15 text-warm'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                            title="Click to cycle status"
                          >
                            {(p.status || 'available').replace(/_/g, ' ')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProp(p.id, p.title)}
                            className="p-1 text-text-muted hover:text-hot cursor-pointer"
                            title="Delete property"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex gap-3 mt-1 text-xs text-text-muted flex-wrap">
                        {p.area && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{p.area}</span>}
                        {p.bhk_config && <span>{p.bhk_config}</span>}
                        {propVisits > 0 && <span>• {propVisits} visits</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Client Info */}
          <div className="bg-card border border-border rounded-xl p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-accent" />
              Client Info
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-text-muted">WhatsApp Phone ID</p>
                <p className="text-text-primary font-mono text-xs mt-0.5">{client.whatsapp_phone_number_id}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Dashboard Users</p>
                <p className="text-text-primary mt-0.5">{data.users.length}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Status</p>
                <p className="mt-0.5">{client.active ? '🟢 Active' : '🔴 Inactive'}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Client Since</p>
                <p className="text-text-primary text-xs mt-0.5">{new Date(client.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center px-4" onClick={() => setShowAddUserModal(false)}>
          <form onSubmit={handleAddUser} className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text-primary">Add Staff / Owner to {client.name}</h3>
              <button type="button" onClick={() => setShowAddUserModal(false)} className="text-text-muted hover:text-text-primary"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Role</label>
                <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as any)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary">
                  <option value="agent">Sales Agent</option>
                  <option value="manager">Project Manager</option>
                  <option value="owner">Co-Owner</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Full Name *</label>
                <input type="text" required value={newUserName} onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Email *</label>
                <input type="email" required value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Password * (min 6 chars)</label>
                <input type="password" required minLength={6} value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              {newUserRole === 'agent' && (
                <div>
                  <label className="block text-xs text-text-muted mb-1">Phone *</label>
                  <input type="tel" required value={newUserPhone} onChange={(e) => setNewUserPhone(e.target.value)} placeholder="+919876543210"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
                </div>
              )}
              {(newUserRole === 'manager' || newUserRole === 'agent') && properties.length > 0 && (
                <div>
                  <label className="block text-xs text-text-muted mb-1">Assign to Venture (Optional)</label>
                  <select value={newUserPropertyId} onChange={(e) => setNewUserPropertyId(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary">
                    <option value="">All Projects (Company Wide)</option>
                    {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={saving} className="flex-1 bg-accent hover:bg-accent/90 text-white py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
                {saving ? 'Adding...' : 'Create User'}
              </button>
              <button type="button" onClick={() => setShowAddUserModal(false)} className="px-4 py-2 bg-secondary border border-border rounded-lg text-sm text-text-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Add Property Modal */}
      {showAddPropModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center px-4" onClick={() => setShowAddPropModal(false)}>
          <form onSubmit={handleAddProperty} className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text-primary">Add Venture to {client.name}</h3>
              <button type="button" onClick={() => setShowAddPropModal(false)} className="text-text-muted hover:text-text-primary"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Venture / Project Title *</label>
                <input type="text" required value={propTitle} onChange={(e) => setPropTitle(e.target.value)} placeholder="e.g. Green Meadows Phase 2"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-muted mb-1">Type</label>
                  <select value={propType} onChange={(e) => setPropType(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary">
                    <option value="plot">Plot</option>
                    <option value="apartment">Apartment</option>
                    <option value="villa">Villa</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Area / Locality *</label>
                  <input type="text" required value={propArea} onChange={(e) => setPropArea(e.target.value)} placeholder="Kanuparthipadu"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Configurations / Sizes</label>
                <input type="text" value={propConfig} onChange={(e) => setPropConfig(e.target.value)} placeholder="200 Sq.Yds, 250 Sq.Yds"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-muted mb-1">Min Price (₹)</label>
                  <input type="number" value={propPriceMin} onChange={(e) => setPropPriceMin(e.target.value)} placeholder="22000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Max Price (₹)</label>
                  <input type="number" value={propPriceMax} onChange={(e) => setPropPriceMax(e.target.value)} placeholder="28000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-muted mb-1">Upload Photo (&lt;=5MB)</label>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingMedia}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || file.size > 5 * 1024 * 1024) return;
                      setUploadingMedia(true);
                      const path = `${clientId}/photos/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
                      const { error } = await supabase.storage.from('property-media').upload(path, file);
                      if (!error) {
                        const { data: pub } = supabase.storage.from('property-media').getPublicUrl(path);
                        setPropPhotos((prev) => (prev ? `${prev}, ${pub.publicUrl}` : pub.publicUrl));
                      }
                      setUploadingMedia(false);
                    }}
                    className="w-full text-[11px] text-text-muted"
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">Upload Brochure PDF (&lt;=15MB)</label>
                  <input
                    type="file"
                    accept="application/pdf"
                    disabled={uploadingMedia}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || file.size > 15 * 1024 * 1024) return;
                      setUploadingMedia(true);
                      const path = `${clientId}/brochures/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
                      const { error } = await supabase.storage.from('property-media').upload(path, file);
                      if (!error) {
                        const { data: pub } = supabase.storage.from('property-media').getPublicUrl(path);
                        setPropBrochure(pub.publicUrl);
                      }
                      setUploadingMedia(false);
                    }}
                    className="w-full text-[11px] text-text-muted"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={saving || uploadingMedia} className="flex-1 bg-accent hover:bg-accent/90 text-white py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
                {saving ? 'Saving...' : uploadingMedia ? 'Uploading...' : 'Add Property'}
              </button>
              <button type="button" onClick={() => setShowAddPropModal(false)} className="px-4 py-2 bg-secondary border border-border rounded-lg text-sm text-text-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Sales Agent Modal */}
      {editingAgent && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center px-4" onClick={() => setEditingAgent(null)}>
          <form onSubmit={handleSaveEditAgent} className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text-primary">Edit Sales Agent — {editingAgent.name}</h3>
              <button type="button" onClick={() => setEditingAgent(null)} className="text-text-muted hover:text-text-primary"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">Full Name *</label>
                <input type="text" required value={editAgentName} onChange={(e) => setEditAgentName(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Calling Phone *</label>
                <input type="tel" required value={editAgentPhone} onChange={(e) => setEditAgentPhone(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">WhatsApp Alert Number</label>
                <input type="tel" value={editAgentWhatsapp} onChange={(e) => setEditAgentWhatsapp(e.target.value)} placeholder="Same as calling phone"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">City</label>
                <input type="text" value={editAgentCity} onChange={(e) => setEditAgentCity(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-text-primary" />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={saving} className="flex-1 bg-accent hover:bg-accent/90 text-white py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Agent'}
              </button>
              <button type="button" onClick={() => setEditingAgent(null)} className="px-4 py-2 bg-secondary border border-border rounded-lg text-sm text-text-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
