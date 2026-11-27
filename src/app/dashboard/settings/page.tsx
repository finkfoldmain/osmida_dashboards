'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  Settings as SettingsIcon,
  Building2,
  Lock,
  Check,
  AlertCircle,
  Users,
  UserPlus,
  ShieldCheck,
  UserCheck,
  Bot,
  Power,
  PowerOff,
  Phone,
  Mail,
  Loader2,
  X,
  Sparkles,
  RefreshCw,
  Building,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';

interface TeamMember {
  id: string;
  user_id: string;
  role: 'owner' | 'manager' | 'agent' | string;
  agent_id: string | null;
  property_id: string | null;
  created_at: string;
  re_agents?: {
    id: string;
    name: string;
    phone: string | null;
    whatsapp_number: string | null;
    active: boolean;
    receives_leads: boolean;
  } | null;
  re_properties?: {
    id: string;
    title: string;
  } | null;
}

interface PropertyOption {
  id: string;
  title: string;
  area: string | null;
  bhk_config: string | null;
  status: string;
}

export default function SettingsPage() {
  const { client, user, session, userRole } = useAuth();
  const [activeTab, setActiveTab] = useState<'team' | 'properties' | 'ai_engine' | 'security'>('team');

  // Team state
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [aiBotActive, setAiBotActive] = useState<boolean>(client?.ai_bot_active ?? true);
  const [togglingBot, setTogglingBot] = useState(false);

  // Ventures / Inventory State
  const [ventureList, setVentureList] = useState<any[]>([]);
  const [loadingVentures, setLoadingVentures] = useState(false);
  const [showAddPropModal, setShowAddPropModal] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propType, setPropType] = useState('apartment');
  const [propArea, setPropArea] = useState('');
  const [propBhk, setPropBhk] = useState('');
  const [propPriceMin, setPropPriceMin] = useState('');
  const [propPriceMax, setPropPriceMax] = useState('');
  const [propStatus, setPropStatus] = useState('available');
  const [savingProp, setSavingProp] = useState(false);
  const [propFeedback, setPropFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Member Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [memberRole, setMemberRole] = useState<'agent' | 'manager' | 'owner'>('agent');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberPropertyId, setMemberPropertyId] = useState('');
  const [memberReceivesLeads, setMemberReceivesLeads] = useState(true);
  const [savingMember, setSavingMember] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // Fetch Team & Settings data
  const fetchTeamData = useCallback(async () => {
    if (!session?.access_token) return;
    setLoadingTeam(true);

    try {
      const url = client?.id ? `/api/client/team?clientId=${client.id}` : '/api/client/team';
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setTeamMembers(data.team || []);
        setProperties(data.properties || []);
        if (data.client?.ai_bot_active !== undefined) {
          setAiBotActive(data.client.ai_bot_active);
        }
      }
    } catch (err) {
      console.error('Error loading team data:', err);
    } finally {
      setLoadingTeam(false);
    }
  }, [session?.access_token, client?.id]);

  useEffect(() => {
    fetchTeamData();
    fetchVentures();
  }, [fetchTeamData]);

  const fetchVentures = useCallback(async () => {
    if (!session?.access_token) return;
    setLoadingVentures(true);
    try {
      const url = client?.id ? `/api/client/properties?clientId=${client.id}` : '/api/client/properties';
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (res.ok) setVentureList(data.properties || []);
    } catch (err) {
      console.error('Error fetching ventures:', err);
    } finally {
      setLoadingVentures(false);
    }
  }, [session?.access_token, client?.id]);

  async function handleCreateProperty(e: React.FormEvent) {
    e.preventDefault();
    setPropFeedback(null);
    setSavingProp(true);

    try {
      const res = await fetch('/api/client/properties', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          title: propTitle.trim(),
          property_type: propType,
          area: propArea.trim(),
          bhk_config: propBhk.trim(),
          price_min: propPriceMin ? Number(propPriceMin) : undefined,
          price_max: propPriceMax ? Number(propPriceMax) : undefined,
          status: propStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create venture');

      setPropFeedback({ type: 'success', text: 'Venture created successfully' });
      setPropTitle('');
      setPropArea('');
      setPropBhk('');
      setPropPriceMin('');
      setPropPriceMax('');
      fetchVentures();
      setTimeout(() => {
        setShowAddPropModal(false);
        setPropFeedback(null);
      }, 1000);
    } catch (err: any) {
      setPropFeedback({ type: 'error', text: err.message || 'Error creating venture' });
    } finally {
      setSavingProp(false);
    }
  }

  async function handleDeleteProperty(id: string) {
    if (!confirm('Are you sure you want to delete this venture?')) return;
    try {
      const res = await fetch(`/api/client/properties?id=${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (res.ok) fetchVentures();
    } catch (err) {
      console.error('Error deleting property:', err);
    }
  }

  async function handleTogglePropStatus(id: string, currentStatus: string) {
    const nextStatus = currentStatus === 'available' ? 'few_units_left' : currentStatus === 'few_units_left' ? 'sold_out' : 'available';
    try {
      const res = await fetch('/api/client/properties', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      if (res.ok) fetchVentures();
    } catch (err) {
      console.error('Error toggling property status:', err);
    }
  }

  // Handle adding team member
  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setModalFeedback(null);
    setSavingMember(true);

    try {
      const res = await fetch('/api/client/team', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          role: memberRole,
          name: memberName.trim(),
          email: memberEmail.trim(),
          password: memberPassword,
          phone: memberPhone.trim() || undefined,
          propertyId: memberRole === 'manager' ? memberPropertyId : undefined,
          receivesLeads: memberReceivesLeads,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setModalFeedback({ type: 'error', text: data.error || 'Failed to add team member' });
      } else {
        setModalFeedback({ type: 'success', text: data.message });
        setTimeout(() => {
          setShowAddModal(false);
          setModalFeedback(null);
          setMemberName('');
          setMemberEmail('');
          setMemberPassword('');
          setMemberPhone('');
          setMemberPropertyId('');
          fetchTeamData();
        }, 1200);
      }
    } catch (err: any) {
      setModalFeedback({ type: 'error', text: err.message || 'Network error' });
    } finally {
      setSavingMember(false);
    }
  }

  // Handle toggling lead distribution for an agent
  async function handleToggleLeadDistribution(agentId: string, currentVal: boolean) {
    if (!session?.access_token) return;
    const newVal = !currentVal;

    // Optimistic UI update
    setTeamMembers((prev) =>
      prev.map((m) =>
        m.re_agents && m.re_agents.id === agentId
          ? { ...m, re_agents: { ...m.re_agents, receives_leads: newVal } }
          : m
      )
    );

    try {
      await fetch('/api/client/team', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'toggle_agent_leads',
          agentId,
          receivesLeads: newVal,
        }),
      });
    } catch (err) {
      console.error('Error toggling agent lead distribution:', err);
      fetchTeamData();
    }
  }

  // Handle master AI Bot kill switch
  async function handleToggleAiBot() {
    if (!session?.access_token) return;
    setTogglingBot(true);
    const newVal = !aiBotActive;

    try {
      const res = await fetch('/api/client/team', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'toggle_ai_bot',
          aiBotActive: newVal,
        }),
      });

      if (res.ok) {
        setAiBotActive(newVal);
      }
    } catch (err) {
      console.error('Error toggling bot:', err);
    } finally {
      setTogglingBot(false);
    }
  }

  // Password update
  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'Password must be at least 6 characters' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Passwords do not match' });
      return;
    }

    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setPasswordMsg({ type: 'error', text: error.message });
    } else {
      setPasswordMsg({ type: 'success', text: 'Password updated successfully' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    setSavingPassword(false);
  }

  // Stats
  const totalAgents = teamMembers.filter((m) => m.role === 'agent').length;
  const totalManagers = teamMembers.filter((m) => m.role === 'manager').length;
  const activeLeadAgents = teamMembers.filter((m) => m.re_agents?.receives_leads).length;

  // Role Access Guard: Sales agents are strictly restricted from company administration
  if (userRole === 'agent') {
    return (
      <div className="py-20 text-center max-w-md mx-auto space-y-3">
        <ShieldCheck className="w-12 h-12 text-warm mx-auto opacity-60" />
        <h2 className="text-lg font-bold text-text-primary">Restricted Access</h2>
        <p className="text-xs text-text-muted">
          Sales agent accounts do not have administrative privileges to modify company settings, team staff, or bot parameters.
        </p>
        <button
          onClick={() => window.location.href = '/dashboard/leads'}
          className="bg-accent/15 border border-accent/30 text-accent hover:bg-accent/25 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all"
        >
          Return to My Leads
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text-primary flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-accent" />
            Company & Team Settings
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-0.5">
            Manage your sales agents, project managers, and automated WhatsApp bot controls
          </p>
        </div>

        {/* Master AI Bot Killswitch Quick Pill */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleAiBot}
            disabled={togglingBot}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              aiBotActive
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-warm/10 border-warm/30 text-warm hover:bg-warm/20'
            }`}
          >
            {togglingBot ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : aiBotActive ? (
              <Power className="w-3.5 h-3.5" />
            ) : (
              <PowerOff className="w-3.5 h-3.5" />
            )}
            <span>AI Bot Engine: {aiBotActive ? 'Active' : 'Suspended'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border gap-2">
        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'team'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Team & Staff Roles ({teamMembers.length})</span>
        </button>

        <button
          onClick={() => { setActiveTab('properties'); fetchVentures(); }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'properties'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Ventures & Inventory ({ventureList.length || properties.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ai_engine')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'ai_engine'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>AI Engine & Profile</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'security'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Security & Password</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: TEAM & STAFF ROLES                                            */}
      {/* ===================================================================== */}
      {activeTab === 'team' && (
        <div className="space-y-6">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-text-muted font-medium">Sales Agents</p>
                <p className="text-xl sm:text-2xl font-bold text-text-primary mt-1">{totalAgents}</p>
                <p className="text-[11px] text-emerald-400 mt-0.5">{activeLeadAgents} receiving leads</p>
              </div>
              <UserCheck className="w-8 h-8 text-accent opacity-80" />
            </div>

            <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-text-muted font-medium">Project Managers</p>
                <p className="text-xl sm:text-2xl font-bold text-text-primary mt-1">{totalManagers}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Venture scoped</p>
              </div>
              <Building className="w-8 h-8 text-accent opacity-80" />
            </div>

            <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-text-muted font-medium">Total Staff Accounts</p>
                <p className="text-xl sm:text-2xl font-bold text-text-primary mt-1">{teamMembers.length}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Unified login portal</p>
              </div>
              <ShieldCheck className="w-8 h-8 text-emerald-400 opacity-80" />
            </div>
          </div>

          {/* Action Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text-primary">Staff Directory & Permissions</h2>
              <p className="text-xs text-text-muted">Control who can access leads, site visits, and WhatsApp conversations</p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-accent hover:bg-accent/90 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-accent/20"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff Member</span>
            </button>
          </div>

          {/* Team Members List */}
          {loadingTeam ? (
            <div className="text-center py-12 bg-card border border-border rounded-xl">
              <Loader2 className="w-6 h-6 text-accent animate-spin mx-auto mb-2" />
              <p className="text-xs text-text-muted">Loading staff accounts...</p>
            </div>
          ) : teamMembers.length === 0 ? (
            <div className="text-center py-12 bg-card border border-border rounded-xl">
              <Users className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium text-text-secondary">No staff members created yet</p>
              <p className="text-xs text-text-muted mt-1">Click &quot;Add Staff Member&quot; to register your sales agents and project managers.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {teamMembers.map((member) => {
                const isAgent = member.role === 'agent';
                const isManager = member.role === 'manager';
                const isOwner = member.role === 'owner' || member.role === 'finkfold_admin';

                return (
                  <div
                    key={member.id}
                    className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:border-accent/30 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center shrink-0">
                        {isOwner ? (
                          <ShieldCheck className="w-5 h-5 text-accent" />
                        ) : isManager ? (
                          <Building className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <UserCheck className="w-5 h-5 text-accent" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-text-primary">
                            {member.re_agents?.name || (isOwner ? 'Builder Owner' : 'Staff User')}
                          </span>

                          {/* Role Badge */}
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                              isOwner
                                ? 'bg-accent/15 text-accent border-accent/30'
                                : isManager
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                : 'bg-secondary text-text-secondary border-border'
                            }`}
                          >
                            {isOwner ? 'Owner' : isManager ? 'Project Manager' : 'Sales Agent'}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="flex items-center gap-3 text-xs text-text-muted mt-1 flex-wrap">
                          {member.re_agents?.phone && (
                            <span className="flex items-center gap-1 text-text-secondary">
                              <Phone className="w-3 h-3 text-accent" />
                              {member.re_agents.phone}
                            </span>
                          )}

                          {isManager && member.re_properties && (
                            <span className="flex items-center gap-1 text-emerald-400 font-medium">
                              <Building2 className="w-3 h-3" />
                              Assigned: {member.re_properties.title}
                            </span>
                          )}

                          <span className="text-text-muted text-[11px]">
                            Joined {new Date(member.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Agent Lead Distribution Control */}
                    {isAgent && member.re_agents && (
                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
                        <div className="text-right">
                          <p className="text-[11px] font-bold text-text-primary">Receives Leads</p>
                          <p className="text-[10px] text-text-muted">
                            {member.re_agents.receives_leads ? 'WhatsApp Bot Assigns Leads' : 'On Leave (Paused)'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleLeadDistribution(member.re_agents!.id, member.re_agents!.receives_leads)}
                          className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                            member.re_agents.receives_leads ? 'bg-accent' : 'bg-secondary border border-border'
                          }`}
                        >
                          <div
                            className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                              member.re_agents.receives_leads ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: VENTURES & INVENTORY MANAGEMENT                                 */}
      {/* ===================================================================== */}
      {activeTab === 'properties' && (
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Building className="w-4 h-4 text-accent" />
                  Real Estate Ventures & Property Inventory
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Manage projects, unit configurations, and pricing. Osmida AI automatically recommends these to buyers on WhatsApp.
                </p>
              </div>

              {userRole !== 'agent' && (
                <button
                  type="button"
                  onClick={() => setShowAddPropModal(true)}
                  className="bg-accent hover:bg-accent/90 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-accent/20 shrink-0 self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Venture</span>
                </button>
              )}
            </div>

            {loadingVentures ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-accent animate-spin" />
              </div>
            ) : ventureList.length === 0 ? (
              <div className="py-12 text-center text-text-muted border border-dashed border-border rounded-xl">
                <Building className="w-10 h-10 mx-auto mb-2 opacity-30 text-accent" />
                <p className="font-semibold text-text-secondary text-sm">No ventures added yet</p>
                <p className="text-xs text-text-muted mt-1 max-w-sm mx-auto">
                  Register your first real estate project or apartment complex to enable WhatsApp AI automated brochures and pricing replies.
                </p>
                {userRole !== 'agent' && (
                  <button
                    type="button"
                    onClick={() => setShowAddPropModal(true)}
                    className="mt-4 bg-accent/15 border border-accent/30 text-accent hover:bg-accent/25 px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all"
                  >
                    + Register Venture
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ventureList.map((p) => {
                  const statusColors: Record<string, string> = {
                    available: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                    few_units_left: 'bg-warm/15 text-warm border-warm/30',
                    sold_out: 'bg-hot/15 text-hot border-hot/30',
                  };
                  const statusLabels: Record<string, string> = {
                    available: 'Available',
                    few_units_left: 'Few Units Left',
                    sold_out: 'Sold Out',
                  };

                  const fmtPrice = (n?: number | null) => {
                    if (!n) return '';
                    if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)} Cr`;
                    if (n >= 100000) return `₹${(n / 100000).toFixed(1)} L`;
                    return `₹${n.toLocaleString('en-IN')}`;
                  };

                  let priceDisplay = 'Price on Request';
                  if (p.price_min && p.price_max) priceDisplay = `${fmtPrice(p.price_min)} - ${fmtPrice(p.price_max)}`;
                  else if (p.price_min) priceDisplay = `From ${fmtPrice(p.price_min)}`;
                  else if (p.price_max) priceDisplay = `Up to ${fmtPrice(p.price_max)}`;

                  return (
                    <div
                      key={p.id}
                      className="bg-secondary/60 border border-border hover:border-accent/30 rounded-xl p-4 transition-all flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-text-primary">{p.title}</h4>
                            <span className="inline-block text-[10px] uppercase font-bold text-accent tracking-wider mt-0.5 capitalize">
                              {p.property_type || 'Residential'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleTogglePropStatus(p.id, p.status)}
                            title="Click to cycle status: Available -> Few Units Left -> Sold Out"
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                              statusColors[p.status] || 'bg-cold/15 text-cold border-cold/30'
                            }`}
                          >
                            {statusLabels[p.status] || p.status}
                          </button>
                        </div>

                        <div className="space-y-1 text-xs">
                          {p.area && (
                            <p className="text-text-secondary flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
                              <span>{p.area}</span>
                            </p>
                          )}
                          {p.bhk_config && (
                            <p className="text-text-muted flex items-center gap-1.5 pl-5">
                              <span>Config:</span>
                              <strong className="text-text-primary">{p.bhk_config}</strong>
                            </p>
                          )}
                          <p className="text-text-muted flex items-center gap-1.5 pl-5">
                            <span>Price:</span>
                            <strong className="text-emerald-400 font-mono">{priceDisplay}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
                        <div className="flex items-center gap-3">
                          <span><strong>{p.total_leads || 0}</strong> leads</span>
                          <span><strong>{p.total_visits || 0}</strong> visits</span>
                        </div>

                        {userRole !== 'agent' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProperty(p.id)}
                            className="text-text-muted hover:text-hot transition-colors p-1 cursor-pointer"
                            title="Delete this venture"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AI ENGINE & COMPANY PROFILE                                    */}
      {/* ===================================================================== */}
      {activeTab === 'ai_engine' && (
        <div className="space-y-6">
          {/* Master AI Bot Killswitch Card */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  aiBotActive ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-warm/15 text-warm border border-warm/30'
                }`}>
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-text-primary">Osmida AI WhatsApp Bot Master Engine</h3>
                  <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                    Master emergency killswitch for your company. When paused, the bot suspends all automatic WhatsApp replies to buyers.
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleAiBot}
                disabled={togglingBot}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 shadow-md ${
                  aiBotActive
                    ? 'bg-warm/15 hover:bg-warm/25 text-warm border border-warm/30'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30'
                }`}
              >
                {togglingBot ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : aiBotActive ? (
                  <>
                    <PowerOff className="w-3.5 h-3.5" />
                    <span>Emergency Stop (Kill Bot)</span>
                  </>
                ) : (
                  <>
                    <Power className="w-3.5 h-3.5" />
                    <span>Resume Automated Bot</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-secondary border border-border text-xs flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${aiBotActive ? 'bg-emerald-400 animate-pulse' : 'bg-warm'}`} />
              <span className="text-text-secondary">
                Status: <strong>{aiBotActive ? 'Active' : 'Suspended'}</strong>. {aiBotActive ? 'Leads are automatically greeted and qualified 24/7.' : 'All incoming messages wait for manual sales representative response.'}
              </span>
            </div>
          </div>

          {/* Company Information Card */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 mb-4">
              <Building2 className="w-4 h-4 text-accent" />
              Company Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-text-muted block mb-1 font-semibold uppercase tracking-wider">Company Name</label>
                <div className="bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-text-primary font-medium">
                  {client?.name || '—'}
                </div>
              </div>
              <div>
                <label className="text-xs text-text-muted block mb-1 font-semibold uppercase tracking-wider">Operating City</label>
                <div className="bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-text-primary font-medium">
                  {client?.city || '—'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-text-muted block mb-1 font-semibold uppercase tracking-wider">Primary Account Owner Email</label>
                <div className="bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-text-primary font-medium">
                  {user?.email || '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SECURITY & PASSWORD                                           */}
      {/* ===================================================================== */}
      {activeTab === 'security' && (
        <div className="bg-card border border-border rounded-xl p-5 max-w-xl">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-accent" />
            Update Account Password
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="text-xs text-text-muted block mb-1 font-semibold">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                placeholder="Enter at least 6 characters"
                minLength={6}
                required
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="text-xs text-text-muted block mb-1 font-semibold">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                placeholder="Re-type new password"
                minLength={6}
                required
                autoComplete="new-password"
              />
            </div>

            {passwordMsg && (
              <div
                className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
                  passwordMsg.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-hot/15 text-hot border border-hot/30'
                }`}
              >
                {passwordMsg.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="bg-accent hover:bg-accent/90 text-white px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ADD STAFF MEMBER (ROLE-BASED CREATION)                         */}
      {/* ===================================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-accent" />
                <h3 className="text-base font-bold text-text-primary">Add Team Member</h3>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setModalFeedback(null);
                }}
                className="text-text-muted hover:text-text-primary cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="p-4 sm:p-5 space-y-4">
              {/* Role Selection */}
              <div>
                <label className="text-xs font-semibold text-text-secondary block mb-1.5 uppercase tracking-wider">
                  Select Role & Scope
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMemberRole('agent')}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      memberRole === 'agent'
                        ? 'bg-accent/15 border-accent text-accent font-bold'
                        : 'bg-secondary border-border text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <UserCheck className="w-4 h-4 mx-auto mb-1" />
                    <span className="text-xs">Sales Agent</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMemberRole('manager')}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      memberRole === 'manager'
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 font-bold'
                        : 'bg-secondary border-border text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <Building className="w-4 h-4 mx-auto mb-1" />
                    <span className="text-xs">Project Manager</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMemberRole('owner')}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      memberRole === 'owner'
                        ? 'bg-accent/15 border-accent text-accent font-bold'
                        : 'bg-secondary border-border text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 mx-auto mb-1" />
                    <span className="text-xs">Co-Owner</span>
                  </button>
                </div>
              </div>

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="e.g. Ramesh Reddy"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">
                    {memberRole === 'agent' ? 'Phone / WhatsApp' : 'Phone (Optional)'}
                  </label>
                  <input
                    type="tel"
                    required={memberRole === 'agent'}
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(e.target.value)}
                    placeholder="+919876543210"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Manager: Project Assignment */}
              {memberRole === 'manager' && (
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">
                    Assign to Venture (Project Scope)
                  </label>
                  <select
                    value={memberPropertyId}
                    onChange={(e) => setMemberPropertyId(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                  >
                    <option value="">All Projects (Company Overview)</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.area || 'Active Venture'})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-text-muted mt-1">
                    The manager will only be able to view and manage leads interested in this specific project.
                  </p>
                </div>
              )}

              {/* Agent: Receives Leads Toggle */}
              {memberRole === 'agent' && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-secondary border border-border">
                  <div>
                    <p className="text-xs font-semibold text-text-primary">Assign WhatsApp Leads</p>
                    <p className="text-[10px] text-text-muted">The WhatsApp AI bot will round-robin assign new leads to this agent.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMemberReceivesLeads(!memberReceivesLeads)}
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      memberReceivesLeads ? 'bg-accent' : 'bg-card border border-border'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${
                        memberReceivesLeads ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )}

              {/* Login Credentials */}
              <div className="pt-2 border-t border-border space-y-3">
                <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Login Credentials for Portal
                </p>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Email (Username)</label>
                  <input
                    type="email"
                    required
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="agent@company.com"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Initial Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={memberPassword}
                    onChange={(e) => setMemberPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Feedback Alert */}
              {modalFeedback && (
                <div
                  className={`flex items-center gap-2 p-3 rounded-lg text-xs ${
                    modalFeedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-hot/15 text-hot border border-hot/30'
                  }`}
                >
                  {modalFeedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{modalFeedback.text}</span>
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs text-text-muted hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="bg-accent hover:bg-accent/90 disabled:opacity-40 text-white px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-accent/20"
                >
                  {savingMember ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ===================================================================== */}
      {/* MODAL: ADD VENTURE / PROPERTY INVENTORY                                */}
      {/* ===================================================================== */}
      {showAddPropModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg p-6 shadow-2xl relative">
            <button
              onClick={() => setShowAddPropModal(false)}
              className="absolute top-4 right-4 text-text-muted hover:text-text-primary p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text-primary">Add Real Estate Venture</h3>
                <p className="text-xs text-text-muted">Register project name, configurations, and pricing for WhatsApp AI brochures</p>
              </div>
            </div>

            <form onSubmit={handleCreateProperty} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-text-secondary block mb-1">Venture / Project Name *</label>
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="e.g. Nature Touch Green Meadows"
                  className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Property Type</label>
                  <select
                    value={propType}
                    onChange={(e) => setPropType(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="apartment">Apartment</option>
                    <option value="villa">Villa / Independent House</option>
                    <option value="plot">Open Plot / Land</option>
                    <option value="commercial">Commercial / Retail</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Location / Area</label>
                  <input
                    type="text"
                    value={propArea}
                    onChange={(e) => setPropArea(e.target.value)}
                    placeholder="e.g. Haranathapuram"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                  </input>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Configuration (BHK)</label>
                  <input
                    type="text"
                    value={propBhk}
                    onChange={(e) => setPropBhk(e.target.value)}
                    placeholder="e.g. 2 & 3 BHK Luxury"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Status</label>
                  <select
                    value={propStatus}
                    onChange={(e) => setPropStatus(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="available">Available</option>
                    <option value="few_units_left">Few Units Left</option>
                    <option value="sold_out">Sold Out</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Min Price (₹)</label>
                  <input
                    type="number"
                    value={propPriceMin}
                    onChange={(e) => setPropPriceMin(e.target.value)}
                    placeholder="e.g. 7500000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Max Price (₹)</label>
                  <input
                    type="number"
                    value={propPriceMax}
                    onChange={(e) => setPropPriceMax(e.target.value)}
                    placeholder="e.g. 12000000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {propFeedback && (
                <div
                  className={`flex items-center gap-2 p-3 rounded-lg text-xs ${
                    propFeedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-hot/15 text-hot border border-hot/30'
                  }`}
                >
                  {propFeedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{propFeedback.text}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPropModal(false)}
                  className="px-4 py-2 text-xs text-text-muted hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProp}
                  className="bg-accent hover:bg-accent/90 disabled:opacity-40 text-white px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-accent/20"
                >
                  {savingProp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Save Venture</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
