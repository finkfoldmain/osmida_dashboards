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
  Upload,
  ExternalLink,
  Video,
  Image as ImageIcon,
  FileText,
  Pencil,
} from 'lucide-react';

const CONFIG_PRESETS: Record<string, string[]> = {
  apartment: ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Duplex', 'Penthouse'],
  villa: ['3 BHK Villa', '4 BHK Villa', '5 BHK Villa', 'Triplex Villa', 'Duplex Villa'],
  plot: ['150 Sq.Yds', '180 Sq.Yds', '200 Sq.Yds', '250 Sq.Yds', '300 Sq.Yds', '400 Sq.Yds', '500+ Sq.Yds'],
  commercial: ['500 Sq.Ft', '1000 Sq.Ft', '2000+ Sq.Ft', 'Retail Shop', 'Full Floor'],
};

const FACING_PRESETS = ['East', 'North', 'West', 'South', 'North-East', 'Corner Plot'];

const AMENITY_PRESETS: Record<string, string[]> = {
  apartment: [
    '100% Vastu',
    'Covered Car Parking',
    'Lift with Power Backup',
    '24/7 Security CCTV',
    'Rooftop Clubhouse',
    'Gym & Fitness',
    'Solar Water Heating',
    'Intercom',
    'Rainwater Harvesting',
  ],
  villa: [
    '100% Vastu',
    'Gated Community',
    'Private Garden',
    'Clubhouse & Swimming Pool',
    '24/7 Security CCTV',
    'Underground Cabling',
    'Childrens Play Area',
    'EV Charging Point',
  ],
  plot: [
    '100% Vastu',
    'Black Top Roads (40ft/30ft)',
    'Underground Drainage',
    'Avenue Plantation',
    'Compound Wall Layout',
    '24/7 Security Gate',
    'Electricity & Street Lights',
    'Park & Walking Track',
    'Spot Registration',
  ],
  commercial: [
    'Main Road Facing',
    'Ample Visitor Parking',
    '100% Power Backup',
    'High-Speed Elevator',
    '24/7 Security CCTV',
    'Fire Safety NOC',
  ],
};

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
  const { client, user, session, userRole, propertyId, isAdmin, isImpersonating } = useAuth();
  const isOwnerOrAdmin = userRole === 'owner' || isAdmin;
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
  const [propPriceUnit, setPropPriceUnit] = useState('total');
  const [propSqft, setPropSqft] = useState('');
  const [propFacing, setPropFacing] = useState('');
  const [customConfigInput, setCustomConfigInput] = useState('');
  const [customFacingInput, setCustomFacingInput] = useState('');
  const [customAmenityInput, setCustomAmenityInput] = useState('');
  const [propRera, setPropRera] = useState('');
  const [propApproval, setPropApproval] = useState('');
  const [propPossession, setPropPossession] = useState('');
  const [propAddress, setPropAddress] = useState('');
  const [propMapsUrl, setPropMapsUrl] = useState('');
  const [propLat, setPropLat] = useState('');
  const [propLng, setPropLng] = useState('');
  const [propPhotos, setPropPhotos] = useState('');
  const [propBrochure, setPropBrochure] = useState('');
  const [propVideo360, setPropVideo360] = useState('');
  const [propAliases, setPropAliases] = useState('');
  const [propAmenities, setPropAmenities] = useState('');
  const [propDescription, setPropDescription] = useState('');
  const [propStatus, setPropStatus] = useState('available');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);
  const [savingProp, setSavingProp] = useState(false);
  const [propFeedback, setPropFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Member Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [memberRole, setMemberRole] = useState<'agent' | 'manager' | 'owner'>('agent');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberWhatsapp, setMemberWhatsapp] = useState('');
  const [memberDesignation, setMemberDesignation] = useState('');
  const [memberCity, setMemberCity] = useState('Nellore');
  const [memberPropertyId, setMemberPropertyId] = useState('');
  const [memberReceivesLeads, setMemberReceivesLeads] = useState(true);
  const [savingMember, setSavingMember] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit Agent Modal State
  const [editingMember, setEditingMember] = useState<any | null>(null);
  const [editAgentName, setEditAgentName] = useState('');
  const [editAgentPhone, setEditAgentPhone] = useState('');
  const [editAgentWhatsapp, setEditAgentWhatsapp] = useState('');
  const [editAgentDesignation, setEditAgentDesignation] = useState('');
  const [editAgentCity, setEditAgentCity] = useState('');
  const [editAgentPropertyId, setEditAgentPropertyId] = useState('');
  const [savingEditAgent, setSavingEditAgent] = useState(false);
  const [editAgentFeedback, setEditAgentFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
        // Exclude the currently logged-in owner from their own Staff Directory list
        const filteredTeam = (data.team || []).filter((m: TeamMember) => m.user_id !== user?.id);
        setTeamMembers(filteredTeam);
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

  function toggleCommaItem(current: string, setter: (v: string) => void, item: string) {
    const items = current.split(',').map((s) => s.trim()).filter(Boolean);
    const exists = items.some((x) => x.toLowerCase() === item.toLowerCase());
    const next = exists
      ? items.filter((x) => x.toLowerCase() !== item.toLowerCase())
      : [...items, item];
    setter(next.join(', '));
  }

  function addCustomCommaItem(current: string, setter: (v: string) => void, input: string, clearInput: () => void) {
    const val = input.trim();
    if (!val) return;
    const items = current.split(',').map((s) => s.trim()).filter(Boolean);
    if (!items.some((x) => x.toLowerCase() === val.toLowerCase())) {
      setter([...items, val].join(', '));
    }
    clearInput();
  }

  async function handlePhotoFileUpload(files: FileList | null) {
    if (!files || !files.length || !client?.id) return;
    setPropFeedback(null);
    setUploadingPhoto(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 5 MB photo limit (WhatsApp API limit). Use the Free Image Compressor button first.`);
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `${client.id}/photos/${Date.now()}_${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('property-media')
          .upload(filePath, file, { cacheControl: '3600', upsert: false });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from('property-media').getPublicUrl(filePath);
        if (pub?.publicUrl) uploadedUrls.push(pub.publicUrl);
      }
      const existing = propPhotos.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
      setPropPhotos([...existing, ...uploadedUrls].join('\n'));
      setPropFeedback({ type: 'success', text: `Uploaded ${uploadedUrls.length} photo(s) successfully.` });
    } catch (err: any) {
      setPropFeedback({ type: 'error', text: err.message || 'Photo upload failed. Make sure "property-media" bucket exists.' });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleBrochureFileUpload(file: File | null) {
    if (!file || !client?.id) return;
    setPropFeedback(null);
    if (file.size > 15 * 1024 * 1024) {
      setPropFeedback({
        type: 'error',
        text: `"${file.name}" exceeds the 15 MB PDF limit. Please compress it with the Free PDF Compressor first.`,
      });
      return;
    }
    setUploadingBrochure(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${client.id}/brochures/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage
        .from('property-media')
        .upload(filePath, file, { cacheControl: '3600', upsert: false });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('property-media').getPublicUrl(filePath);
      if (pub?.publicUrl) {
        setPropBrochure(pub.publicUrl);
        setPropFeedback({ type: 'success', text: 'Brochure PDF uploaded successfully.' });
      }
    } catch (err: any) {
      setPropFeedback({ type: 'error', text: err.message || 'Brochure upload failed. Make sure "property-media" bucket exists.' });
    } finally {
      setUploadingBrochure(false);
    }
  }

  async function handleCreateProperty(e: React.FormEvent) {
    e.preventDefault();
    setPropFeedback(null);
    setSavingProp(true);

    try {
      const parsedPhotos = propPhotos
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedAmenities = propAmenities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const parsedAliases = propAliases
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const url = client?.id ? `/api/client/properties?clientId=${client.id}` : '/api/client/properties';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          title: propTitle.trim(),
          property_type: propType,
          area: propArea.trim(),
          city: client?.city || 'Nellore',
          bhk_config: propBhk.trim(),
          sqft: propSqft ? Number(propSqft) : undefined,
          price_min: propPriceMin ? Number(propPriceMin) : undefined,
          price_max: propPriceMax ? Number(propPriceMax) : undefined,
          price_unit: propPriceUnit,
          facing: propFacing.trim() || undefined,
          rera_number: propRera.trim() || undefined,
          approval_type: propApproval.trim() || undefined,
          possession_date: propPossession.trim() || undefined,
          location_address: propAddress.trim() || undefined,
          maps_url: propMapsUrl.trim() || undefined,
          location_lat: propLat ? Number(propLat) : undefined,
          location_lng: propLng ? Number(propLng) : undefined,
          photo_urls: parsedPhotos,
          brochure_url: propBrochure.trim() || undefined,
          video_360_url: propVideo360.trim() || undefined,
          amenities: parsedAmenities,
          aliases: parsedAliases,
          description: propDescription.trim() || undefined,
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
      setPropPriceUnit('total');
      setPropSqft('');
      setPropFacing('');
      setPropRera('');
      setPropApproval('');
      setPropPossession('');
      setPropAddress('');
      setPropMapsUrl('');
      setPropLat('');
      setPropLng('');
      setPropPhotos('');
      setPropBrochure('');
      setPropVideo360('');
      setPropAliases('');
      setPropAmenities('');
      setPropDescription('');
      setCustomConfigInput('');
      setCustomFacingInput('');
      setCustomAmenityInput('');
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
      const url = client?.id ? `/api/client/properties?id=${id}&clientId=${client.id}` : `/api/client/properties?id=${id}`;
      const res = await fetch(url, {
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
      const url = client?.id ? `/api/client/properties?clientId=${client.id}` : '/api/client/properties';
      const res = await fetch(url, {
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
      const url = client?.id ? `/api/client/team?clientId=${client.id}` : '/api/client/team';
      const res = await fetch(url, {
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
          whatsappNumber: memberWhatsapp.trim() || memberPhone.trim() || undefined,
          designation: memberDesignation.trim() || undefined,
          city: memberCity.trim() || client?.city || 'Nellore',
          propertyId: memberRole === 'manager' || memberRole === 'agent' ? memberPropertyId : undefined,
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
          setMemberWhatsapp('');
          setMemberDesignation('');
          setMemberCity('Nellore');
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
      const url = client?.id ? `/api/client/team?clientId=${client.id}` : '/api/client/team';
      await fetch(url, {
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
      const url = client?.id ? `/api/client/team?clientId=${client.id}` : '/api/client/team';
      const res = await fetch(url, {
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

  // Master Admin Guard: Never mix Client Company Settings into Platform Admin mode
  if (isAdmin && !isImpersonating) {
    return (
      <div className="py-20 text-center max-w-md mx-auto space-y-3">
        <ShieldCheck className="w-12 h-12 text-accent mx-auto opacity-75" />
        <h2 className="text-lg font-bold text-text-primary">Platform Admin Mode</h2>
        <p className="text-xs text-text-muted">
          Company &amp; Team Settings belong to individual client workspaces. Click &quot;Impersonate&quot; on a client in the Admin Panel to manage their team, ventures, or bot settings.
        </p>
        <button
          onClick={() => (window.location.href = '/dashboard/admin')}
          className="bg-accent/15 border border-accent/30 text-accent hover:bg-accent/25 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all"
        >
          Go to Admin Panel
        </button>
      </div>
    );
  }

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

        {/* Master AI Bot Killswitch Quick Pill (Owner / Admin only) */}
        {isOwnerOrAdmin && (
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
        )}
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

        {isOwnerOrAdmin && (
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
        )}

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
                            {(member as any).name || member.re_agents?.name || (isOwner ? 'Builder Owner' : 'Staff User')}
                          </span>
                          {(member as any).email && (
                            <span className="text-xs text-text-muted">({(member as any).email})</span>
                          )}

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

                    {/* Right Side Controls: Lead Distribution + Remove Staff */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
                      {isAgent && member.re_agents && (
                        <>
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
                        </>
                      )}

                      {isAgent && member.re_agents && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMember(member);
                            setEditAgentName(member.re_agents?.name || (member as any).name || '');
                            setEditAgentPhone(member.re_agents?.phone || '');
                            setEditAgentWhatsapp(member.re_agents?.whatsapp_number || '');
                            setEditAgentDesignation((member.re_agents as any)?.agency_name || '');
                            setEditAgentCity((member.re_agents as any)?.city || '');
                            setEditAgentPropertyId(member.property_id || '');
                            setEditAgentFeedback(null);
                          }}
                          className="p-2 rounded-lg text-text-muted hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer"
                          title="Edit agent phone & details"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {member.user_id !== user?.id && (isOwnerOrAdmin || isAgent) && (
                        <button
                          type="button"
                          onClick={async () => {
                            const label = (member as any).name || member.re_agents?.name || (member as any).email || 'this staff member';
                            if (!window.confirm(`Remove ${label}? Their portal access and new WhatsApp lead assignments will be revoked immediately.`)) return;
                            const params = new URLSearchParams();
                            if (member.user_id) params.set('userId', member.user_id);
                            if (member.agent_id) params.set('agentId', member.agent_id);
                            if (client?.id) params.set('clientId', client.id);
                            const res = await fetch(`/api/client/team?${params.toString()}`, {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${session?.access_token}` },
                            });
                            if (res.ok) {
                              fetchTeamData();
                            }
                          }}
                          className="p-2 rounded-lg text-text-muted hover:text-hot hover:bg-hot/10 transition-colors cursor-pointer"
                          title="Remove staff member"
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

              {isOwnerOrAdmin && (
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
                {isOwnerOrAdmin && (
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
                {ventureList
                  .filter((p) => !(userRole === 'manager' && propertyId) || p.id === propertyId)
                  .map((p) => {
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

                        {isOwnerOrAdmin && (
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

                  {isOwnerOrAdmin && (
                    <>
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
                    </>
                  )}
                </div>
              </div>

              {/* Name, Designation & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Full Name *</label>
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
                  <label className="text-xs font-medium text-text-secondary block mb-1">Designation / Branch</label>
                  <input
                    type="text"
                    value={memberDesignation}
                    onChange={(e) => setMemberDesignation(e.target.value)}
                    placeholder={memberRole === 'agent' ? 'e.g. Senior Sales Executive' : 'e.g. Project Head'}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Calling Phone, WhatsApp Alert Number & City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">
                    {memberRole === 'agent' ? 'Calling Phone *' : 'Phone (Optional)'}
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

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">
                    WhatsApp Alert Number
                  </label>
                  <input
                    type="tel"
                    value={memberWhatsapp}
                    onChange={(e) => setMemberWhatsapp(e.target.value)}
                    placeholder="Same as phone if blank"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Operating City</label>
                  <input
                    type="text"
                    value={memberCity}
                    onChange={(e) => setMemberCity(e.target.value)}
                    placeholder="Nellore"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Project / Venture Assignment (for Manager & Agent) */}
              {(memberRole === 'manager' || memberRole === 'agent') && (
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">
                    Assign to Venture {memberRole === 'agent' ? '(Optional)' : '(Project Scope)'}
                  </label>
                  <select
                    value={userRole === 'manager' && propertyId ? propertyId : memberPropertyId}
                    onChange={(e) => setMemberPropertyId(e.target.value)}
                    disabled={userRole === 'manager' && !!propertyId}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent cursor-pointer disabled:opacity-75"
                  >
                    {!(userRole === 'manager' && propertyId) && (
                      <option value="">All Projects (Company Wide)</option>
                    )}
                    {properties
                      .filter((p) => !(userRole === 'manager' && propertyId) || p.id === propertyId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.area || 'Active Venture'})
                        </option>
                      ))}
                  </select>
                  <p className="text-[10px] text-text-muted mt-1">
                    {memberRole === 'manager'
                      ? 'The manager will only view and manage leads for this project.'
                      : 'Optional: scope this agent to a specific project or leave as All Projects.'}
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
                    autoComplete="off"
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
                    autoComplete="new-password"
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
          <div className="bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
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
                <p className="text-xs text-text-muted">Register project details, photos, PDF brochure &amp; map location for WhatsApp AI</p>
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
                  placeholder="e.g. C.V. Green Meadows"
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
                  <label className="text-xs font-medium text-text-secondary block mb-1">Locality / Area</label>
                  <input
                    type="text"
                    value={propArea}
                    onChange={(e) => setPropArea(e.target.value)}
                    placeholder="e.g. Magunta Layout, Nellore"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Multi-select Configurations / Plot Sizes */}
              <div>
                <label className="text-xs font-medium text-text-secondary block mb-1.5">
                  {propType === 'plot' ? 'Available Plot Sizes (Select multiple or add custom)' : 'Configurations / Sizes (Select multiple or add custom)'}
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(CONFIG_PRESETS[propType] || CONFIG_PRESETS.apartment).map((cfg) => {
                    const selected = propBhk.split(',').map((s) => s.trim().toLowerCase()).includes(cfg.toLowerCase());
                    return (
                      <button
                        key={cfg}
                        type="button"
                        onClick={() => toggleCommaItem(propBhk, setPropBhk, cfg)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                          selected
                            ? 'bg-accent/20 border-accent text-accent'
                            : 'bg-secondary border-border text-text-secondary hover:border-accent/40'
                        }`}
                      >
                        {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        <span>{cfg}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={propBhk}
                    onChange={(e) => setPropBhk(e.target.value)}
                    placeholder={propType === 'plot' ? 'Selected sizes (e.g. 150 Sq.Yds, 200 Sq.Yds)' : 'Selected configs (e.g. 2 BHK, 3 BHK)'}
                    className="flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={customConfigInput}
                      onChange={(e) => setCustomConfigInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomCommaItem(propBhk, setPropBhk, customConfigInput, () => setCustomConfigInput(''));
                        }
                      }}
                      placeholder="Custom size..."
                      className="w-28 bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomCommaItem(propBhk, setPropBhk, customConfigInput, () => setCustomConfigInput(''))}
                      className="px-2.5 py-1.5 bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Multi-select Facing */}
              <div>
                <label className="text-xs font-medium text-text-secondary block mb-1.5">
                  Available Facing (Select multiple or add custom)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {FACING_PRESETS.map((face) => {
                    const selected = propFacing.split(',').map((s) => s.trim().toLowerCase()).includes(face.toLowerCase());
                    return (
                      <button
                        key={face}
                        type="button"
                        onClick={() => toggleCommaItem(propFacing, setPropFacing, face)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                          selected
                            ? 'bg-accent/20 border-accent text-accent'
                            : 'bg-secondary border-border text-text-secondary hover:border-accent/40'
                        }`}
                      >
                        {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        <span>{face}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={propFacing}
                    onChange={(e) => setPropFacing(e.target.value)}
                    placeholder="e.g. East, North, Corner Plot"
                    className="flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={customFacingInput}
                      onChange={(e) => setCustomFacingInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomCommaItem(propFacing, setPropFacing, customFacingInput, () => setCustomFacingInput(''));
                        }
                      }}
                      placeholder="Other facing..."
                      className="w-28 bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => addCustomCommaItem(propFacing, setPropFacing, customFacingInput, () => setCustomFacingInput(''))}
                      className="px-2.5 py-1.5 bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Min Price (₹)</label>
                  <input
                    type="number"
                    value={propPriceMin}
                    onChange={(e) => setPropPriceMin(e.target.value)}
                    placeholder="e.g. 4500000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Max Price (₹)</label>
                  <input
                    type="number"
                    value={propPriceMax}
                    onChange={(e) => setPropPriceMax(e.target.value)}
                    placeholder="e.g. 8500000"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Price Unit</label>
                  <select
                    value={propPriceUnit}
                    onChange={(e) => setPropPriceUnit(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="total">Total Price</option>
                    <option value="per_sqft">Per Sq.Ft</option>
                    <option value="per_sqyd">Per Sq.Yard</option>
                  </select>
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

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Area (Sq.Ft / Yds)</label>
                  <input
                    type="number"
                    value={propSqft}
                    onChange={(e) => setPropSqft(e.target.value)}
                    placeholder="e.g. 1650"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Approval Type</label>
                  <select
                    value={propApproval}
                    onChange={(e) => setPropApproval(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="">Select Approval...</option>
                    <option value="CRDA">CRDA Approved</option>
                    <option value="DTCP">DTCP Approved</option>
                    <option value="AP-RERA">AP-RERA Registered</option>
                    <option value="CRDA & RERA">CRDA &amp; RERA</option>
                    <option value="HMDA">HMDA Approved</option>
                    <option value="Panchayat / Grama Kantam">Panchayat / Grama Kantam</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">RERA / LP Number</label>
                  <input
                    type="text"
                    value={propRera}
                    onChange={(e) => setPropRera(e.target.value)}
                    placeholder="AP-RERA-NLR-..."
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Possession</label>
                  <input
                    type="text"
                    value={propPossession}
                    onChange={(e) => setPropPossession(e.target.value)}
                    placeholder="Ready / Dec 2026"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Location Section */}
              <div className="pt-2 border-t border-border space-y-3">
                <p className="text-[11px] font-semibold text-accent uppercase tracking-wider">
                  Site Location (Sent on WhatsApp Pin)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Full Site Address</label>
                    <input
                      type="text"
                      value={propAddress}
                      onChange={(e) => setPropAddress(e.target.value)}
                      placeholder="Survey No / Landmark, Nellore"
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Google Maps Link</label>
                    <input
                      type="url"
                      value={propMapsUrl}
                      onChange={(e) => setPropMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Latitude (Optional)</label>
                    <input
                      type="number"
                      step="any"
                      value={propLat}
                      onChange={(e) => setPropLat(e.target.value)}
                      placeholder="e.g. 14.4426"
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Longitude (Optional)</label>
                    <input
                      type="number"
                      step="any"
                      value={propLng}
                      onChange={(e) => setPropLng(e.target.value)}
                      placeholder="e.g. 79.9865"
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Media Section: Direct Upload + Free Compressors + 360° Video */}
              <div className="pt-2 border-t border-border space-y-3">
                <p className="text-[11px] font-semibold text-accent uppercase tracking-wider">
                  Photos, Brochure &amp; 360° Video (Sent by WhatsApp AI)
                </p>

                {/* Photos Upload + Compressor */}
                <div className="p-3 rounded-xl bg-secondary/50 border border-border space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-text-primary flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-accent" />
                        Project Photos
                      </span>
                      <span className="text-[10px] text-saffron block">
                        Max 5 MB per photo (Meta WhatsApp &amp; Supabase limit)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href="https://tinypng.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-saffron/15 hover:bg-saffron/25 text-saffron border border-saffron/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Compress Image (Free)
                      </a>
                      <label className="px-3 py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                        {uploadingPhoto ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                        <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo(s)'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="hidden"
                          disabled={uploadingPhoto}
                          onChange={(e) => handlePhotoFileUpload(e.target.files)}
                        />
                      </label>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={propPhotos}
                    onChange={(e) => setPropPhotos(e.target.value)}
                    placeholder="Uploaded photo URLs appear here automatically (or paste URLs)"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                {/* Brochure PDF Upload + Compressor */}
                <div className="p-3 rounded-xl bg-secondary/50 border border-border space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-text-primary flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-accent" />
                        Brochure PDF
                      </span>
                      <span className="text-[10px] text-saffron block">
                        Max 15 MB PDF (keeps Supabase storage fast &amp; within capacity)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href="https://www.ilovepdf.com/compress_pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-saffron/15 hover:bg-saffron/25 text-saffron border border-saffron/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Compress PDF (Free)
                      </a>
                      <label className="px-3 py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                        {uploadingBrochure ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                        <span>{uploadingBrochure ? 'Uploading...' : 'Upload PDF'}</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          disabled={uploadingBrochure}
                          onChange={(e) => handleBrochureFileUpload(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  </div>
                  <input
                    type="url"
                    value={propBrochure}
                    onChange={(e) => setPropBrochure(e.target.value)}
                    placeholder="Uploaded brochure PDF URL appears here (or paste URL)"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                {/* 360° Virtual Tour / Video Link + Video Compressor */}
                <div className="p-3 rounded-xl bg-secondary/50 border border-border space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-text-primary flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-accent" />
                        360° Video / Virtual Tour Link
                      </span>
                      <span className="text-[10px] text-text-muted block">
                        Paste YouTube, Matterport, or 360° tour link — the WhatsApp bot sends this to buyers
                      </span>
                    </div>
                    <a
                      href="https://www.freeconvert.com/video-compressor"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-saffron/15 hover:bg-saffron/25 text-saffron border border-saffron/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Compress Video (Free)
                    </a>
                  </div>
                  <input
                    type="url"
                    value={propVideo360}
                    onChange={(e) => setPropVideo360(e.target.value)}
                    placeholder="https://youtube.com/... or https://my.matterport.com/..."
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Property-Type-Specific Amenities with + Quick Add + Manual Add */}
              <div className="pt-2 border-t border-border space-y-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1.5">
                    Amenities for {propType.charAt(0).toUpperCase() + propType.slice(1)} (Click + to add, or type custom)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {(AMENITY_PRESETS[propType] || AMENITY_PRESETS.apartment).map((am) => {
                      const selected = propAmenities.split(',').map((s) => s.trim().toLowerCase()).includes(am.toLowerCase());
                      return (
                        <button
                          key={am}
                          type="button"
                          onClick={() => toggleCommaItem(propAmenities, setPropAmenities, am)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                            selected
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                              : 'bg-secondary border-border text-text-secondary hover:border-accent/40'
                          }`}
                        >
                          {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          <span>{am}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={propAmenities}
                      onChange={(e) => setPropAmenities(e.target.value)}
                      placeholder="Selected amenities appear here..."
                      className="flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                    />
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={customAmenityInput}
                        onChange={(e) => setCustomAmenityInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomCommaItem(propAmenities, setPropAmenities, customAmenityInput, () => setCustomAmenityInput(''));
                          }
                        }}
                        placeholder="Other amenity..."
                        className="w-32 bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomCommaItem(propAmenities, setPropAmenities, customAmenityInput, () => setCustomAmenityInput(''))}
                        className="px-2.5 py-1.5 bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Bot Search Nicknames / Aliases</label>
                    <input
                      type="text"
                      value={propAliases}
                      onChange={(e) => setPropAliases(e.target.value)}
                      placeholder="e.g. emerald, magunta flats, cv project"
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Project Description</label>
                    <textarea
                      rows={2}
                      value={propDescription}
                      onChange={(e) => setPropDescription(e.target.value)}
                      placeholder="Short highlights for the AI advisor..."
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent"
                    />
                  </div>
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

      {/* ===================================================================== */}
      {/* MODAL: EDIT SALES AGENT DETAILS                                       */}
      {/* ===================================================================== */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-text-primary">Edit Sales Agent Details</h3>
                <p className="text-xs text-text-muted">Update calling phone, WhatsApp alert number, or branch</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="text-text-muted hover:text-text-primary p-1 rounded-lg hover:bg-secondary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingEditAgent(true);
                setEditAgentFeedback(null);
                try {
                  const res = await fetch(`/api/client/team${client?.id ? `?clientId=${client.id}` : ''}`, {
                    method: 'PATCH',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${session?.access_token}`,
                    },
                    body: JSON.stringify({
                      action: 'update_agent',
                      agentId: editingMember.re_agents?.id || editingMember.agent_id,
                      userId: editingMember.user_id || undefined,
                      name: editAgentName,
                      phone: editAgentPhone,
                      whatsappNumber: editAgentWhatsapp,
                      designation: editAgentDesignation,
                      city: editAgentCity,
                      propertyId: isOwnerOrAdmin ? editAgentPropertyId : undefined,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setEditAgentFeedback({ type: 'error', text: data.error || 'Failed to update agent' });
                  } else {
                    setEditAgentFeedback({ type: 'success', text: 'Agent details updated!' });
                    await fetchTeamData();
                    setTimeout(() => setEditingMember(null), 600);
                  }
                } catch {
                  setEditAgentFeedback({ type: 'error', text: 'Network error updating agent' });
                } finally {
                  setSavingEditAgent(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editAgentName}
                    onChange={(e) => setEditAgentName(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Designation</label>
                  <input
                    type="text"
                    value={editAgentDesignation}
                    onChange={(e) => setEditAgentDesignation(e.target.value)}
                    placeholder="Senior Sales Executive"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Calling Phone *</label>
                  <input
                    type="tel"
                    required
                    value={editAgentPhone}
                    onChange={(e) => setEditAgentPhone(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">WhatsApp Alert Number</label>
                  <input
                    type="tel"
                    value={editAgentWhatsapp}
                    onChange={(e) => setEditAgentWhatsapp(e.target.value)}
                    placeholder="Same as calling phone"
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-text-secondary block mb-1">Operating City</label>
                  <input
                    type="text"
                    value={editAgentCity}
                    onChange={(e) => setEditAgentCity(e.target.value)}
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                {isOwnerOrAdmin && (
                  <div>
                    <label className="text-xs font-medium text-text-secondary block mb-1">Assigned Venture</label>
                    <select
                      value={editAgentPropertyId}
                      onChange={(e) => setEditAgentPropertyId(e.target.value)}
                      className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent cursor-pointer"
                    >
                      <option value="">All Projects (Company Wide)</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {editAgentFeedback && (
                <div
                  className={`flex items-center gap-2 p-2.5 rounded-lg text-xs ${
                    editAgentFeedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-hot/15 text-hot border border-hot/30'
                  }`}
                >
                  {editAgentFeedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{editAgentFeedback.text}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 text-xs text-text-muted hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditAgent}
                  className="bg-accent hover:bg-accent/90 disabled:opacity-40 text-white px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  {savingEditAgent ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
