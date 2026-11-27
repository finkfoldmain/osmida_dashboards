import { supabase } from '@/lib/supabase';

interface LogAuditParams {
  clientId?: string | null;
  userId?: string | null;
  action: 'bot_paused' | 'bot_resumed' | 'lead_exported' | 'stage_updated' | 'agent_assigned' | string;
  entityType: 'lead' | 'client' | 'visit' | 'property' | string;
  entityId?: string | null;
  metadata?: Record<string, any>;
}

export async function logAuditEvent({
  clientId,
  userId,
  action,
  entityType,
  entityId,
  metadata = {},
}: LogAuditParams) {
  try {
    let resolvedUserId = userId;
    let resolvedClientId = clientId;

    // If userId not provided, get from current session
    if (!resolvedUserId) {
      const { data: { session } } = await supabase.auth.getSession();
      resolvedUserId = session?.user?.id || null;
    }

    // If clientId not provided, fetch user's first mapping
    if (!resolvedClientId && resolvedUserId) {
      let { data: mapping } = await supabase
        .from('osmida_client_users')
        .select('client_id')
        .eq('user_id', resolvedUserId)
        .limit(1)
        .maybeSingle();

      if (!mapping) {
        const { data: fb } = await supabase
          .from('ff_client_users')
          .select('client_id')
          .eq('user_id', resolvedUserId)
          .limit(1)
          .maybeSingle();
        mapping = fb;
      }

      resolvedClientId = mapping?.client_id || null;
    }

    if (!resolvedClientId) {
      // Cannot log without client_id due to foreign key
      return;
    }

    const auditPayload = {
      client_id: resolvedClientId,
      user_id: resolvedUserId,
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      metadata,
    };

    const { error } = await supabase.from('osmida_audit_logs').insert(auditPayload);
    if (error) {
      await supabase.from('ff_audit_logs').insert(auditPayload);
    }
  } catch (err) {
    // Audit logging shouldn't crash caller
    console.error('Failed to write audit log:', err);
  }
}
