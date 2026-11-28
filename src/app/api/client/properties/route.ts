import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { logAuditEvent } from '@/lib/audit';

// Helper to authenticate user and resolve their client_id
async function resolveClient(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.slice(7);
  const db = getSupabaseAdmin(req);
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return null;

  const userEmail = (user.email || '').toLowerCase().trim();
  const isMasterAdmin =
    userEmail === 'kirankumarkotapuri200@gmail.com' ||
    userEmail.includes('admin') ||
    user.app_metadata?.role === 'admin' ||
    user.user_metadata?.role === 'admin';

  // Find mapping
  let { data: mapping } = await db
    .from('osmida_client_users')
    .select('client_id, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!mapping) {
    const { data: fallback } = await db
      .from('ff_client_users')
      .select('client_id, role')
      .eq('user_id', user.id)
      .maybeSingle();
    mapping = fallback;
  }

  const requestedClientId = req.nextUrl.searchParams.get('clientId');
  let effectiveClientId = mapping?.client_id || requestedClientId;

  if (isMasterAdmin && requestedClientId) {
    effectiveClientId = requestedClientId;
  }

  if (!effectiveClientId && isMasterAdmin) {
    const { data: firstClient } = await db.from('osmida_clients').select('id').limit(1).maybeSingle();
    effectiveClientId = firstClient?.id || null;
  }

  if (!effectiveClientId) return null;
  return { userId: user.id, clientId: effectiveClientId, role: mapping?.role || 'owner', db };
}

// -----------------------------------------------------------------------------
// GET: LIST ALL PROPERTIES FOR CLIENT
// -----------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const auth = await resolveClient(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { clientId, db } = auth;

  try {
    const { data: properties, error } = await db
      .from('re_properties')
      .select('id, title, property_type, purpose, area, city, bhk_config, sqft, price_min, price_max, price_unit, status, rera_number, approval_type, possession_date, facing, description, brochure_url, photo_urls, video_360_url, location_address, maps_url, location_lat, location_lng, amenities, aliases, created_at')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Get lead interest count for each property (supports property_id & focus_property_id)
    const { data: leads } = await db
      .from('re_buyer_leads')
      .select('property_id, focus_property_id')
      .eq('client_id', clientId);

    // Get visits count for each property
    const { data: visits } = await db
      .from('re_site_visits')
      .select('property_id')
      .eq('client_id', clientId);

    const enriched = (properties || []).map((p) => ({
      ...p,
      total_leads: (leads || []).filter((l) => l.property_id === p.id || l.focus_property_id === p.id).length,
      total_visits: (visits || []).filter((v) => v.property_id === p.id).length,
    }));

    return NextResponse.json({ properties: enriched });
  } catch (err: any) {
    console.error('Error fetching properties:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch properties' }, { status: 500 });
  }
}

// -----------------------------------------------------------------------------
// POST: CREATE NEW VENTURE / PROPERTY
// -----------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  const auth = await resolveClient(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (auth.role === 'agent') {
    return NextResponse.json({ error: 'Only owners and managers can add ventures' }, { status: 403 });
  }

  const { clientId, userId, db } = auth;
  const body = await req.json();
  const {
    title,
    property_type = 'apartment',
    purpose,
    area,
    city = 'Nellore',
    bhk_config,
    sqft,
    price_min,
    price_max,
    price_unit,
    price_per_sqft,
    status = 'available',
    rera_number,
    approval_type,
    possession_date,
    facing,
    description,
    brochure_url,
    photo_urls = [],
    video_360_url,
    location_address,
    maps_url,
    location_lat,
    location_lng,
    amenities = [],
    aliases = [],
  } = body;

  if (!title?.trim()) {
    return NextResponse.json({ error: 'Venture title is required' }, { status: 400 });
  }

  try {
    const insertPayload: Record<string, any> = {
      client_id: clientId,
      title: title.trim(),
      property_type,
      area: area?.trim() || null,
      city: city?.trim() || 'Nellore',
      bhk_config: bhk_config?.trim() || null,
      sqft: sqft ? Number(sqft) : null,
      price_min: price_min ? Number(price_min) : null,
      price_max: price_max ? Number(price_max) : null,
      price_per_sqft: price_per_sqft ? Number(price_per_sqft) : null,
      status,
      rera_number: rera_number?.trim() || null,
      approval_type: approval_type?.trim() || null,
      possession_date: possession_date?.trim() || null,
      facing: facing?.trim() || null,
      description: description?.trim() || null,
      brochure_url: brochure_url?.trim() || null,
      photo_urls: Array.isArray(photo_urls) && photo_urls.length > 0 ? photo_urls : null,
      video_360_url: video_360_url?.trim() || null,
      location_address: location_address?.trim() || null,
      maps_url: maps_url?.trim() || null,
      location_lat: location_lat ? Number(location_lat) : null,
      location_lng: location_lng ? Number(location_lng) : null,
      amenities: Array.isArray(amenities) ? amenities : [],
      aliases: Array.isArray(aliases) ? aliases : [],
    };
    if (purpose) insertPayload.purpose = purpose;
    if (price_unit) insertPayload.price_unit = price_unit;

    const { data: newProp, error } = await db
      .from('re_properties')
      .insert(insertPayload)
      .select()
      .single();

    if (error) throw error;

    // Also register photos & brochure in re_property_media if present
    const mediaRows: any[] = [];
    if (Array.isArray(photo_urls)) {
      photo_urls.forEach((url: string, idx: number) => {
        if (url?.trim()) {
          mediaRows.push({
            client_id: clientId,
            property_id: newProp.id,
            kind: 'image',
            category: 'gallery',
            url: url.trim(),
            sort_order: idx + 1,
            is_active: true,
          });
        }
      });
    }
    if (brochure_url?.trim()) {
      mediaRows.push({
        client_id: clientId,
        property_id: newProp.id,
        kind: 'document',
        category: 'brochure',
        url: brochure_url.trim(),
        sort_order: 1,
        is_active: true,
      });
    }
    if (mediaRows.length > 0) {
      await db.from('re_property_media').insert(mediaRows);
    }

    await logAuditEvent({
      clientId,
      action: 'property_created',
      entityType: 'property',
      entityId: newProp.id,
      metadata: { title, area, bhk_config, created_by: userId },
    });

    return NextResponse.json({ success: true, property: newProp });
  } catch (err: any) {
    console.error('Error creating property:', err);
    return NextResponse.json({ error: err.message || 'Failed to create property' }, { status: 500 });
  }
}

// -----------------------------------------------------------------------------
// PATCH: UPDATE PROPERTY DETAILS OR STATUS
// -----------------------------------------------------------------------------
export async function PATCH(req: NextRequest) {
  const auth = await resolveClient(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (auth.role === 'agent') {
    return NextResponse.json({ error: 'Only owners and managers can update ventures' }, { status: 403 });
  }

  const { clientId, db } = auth;
  const body = await req.json();
  const { id, title, property_type, area, bhk_config, price_min, price_max, status } = body;

  if (!id) {
    return NextResponse.json({ error: 'Property ID is required' }, { status: 400 });
  }

  try {
    const updates: Record<string, any> = {};
    if (title !== undefined) updates.title = title.trim();
    if (property_type !== undefined) updates.property_type = property_type;
    if (area !== undefined) updates.area = area?.trim() || null;
    if (bhk_config !== undefined) updates.bhk_config = bhk_config?.trim() || null;
    if (price_min !== undefined) updates.price_min = price_min ? Number(price_min) : null;
    if (price_max !== undefined) updates.price_max = price_max ? Number(price_max) : null;
    if (status !== undefined) updates.status = status;

    const { data: updated, error } = await db
      .from('re_properties')
      .update(updates)
      .eq('id', id)
      .eq('client_id', clientId)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, property: updated });
  } catch (err: any) {
    console.error('Error updating property:', err);
    return NextResponse.json({ error: err.message || 'Failed to update property' }, { status: 500 });
  }
}

// -----------------------------------------------------------------------------
// DELETE: DELETE A PROPERTY
// -----------------------------------------------------------------------------
export async function DELETE(req: NextRequest) {
  const auth = await resolveClient(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (auth.role !== 'owner' && auth.role !== 'osmida_admin') {
    return NextResponse.json({ error: 'Only company owners can delete ventures' }, { status: 403 });
  }

  const { clientId, db } = auth;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Property ID is required' }, { status: 400 });
  }

  try {
    const { error } = await db
      .from('re_properties')
      .delete()
      .eq('id', id)
      .eq('client_id', clientId);

    if (error) throw error;

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    console.error('Error deleting property:', err);
    return NextResponse.json({ error: err.message || 'Failed to delete property' }, { status: 500 });
  }
}
