import { getAdminSupabase } from './supabase';

export async function recordAdminAudit(params: {
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const admin = getAdminSupabase();
    await admin.from('audit_logs').insert({
      actor_email: params.actorEmail,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      details: params.details ?? {},
    });
  } catch {
    // Non-blocking audit logging; never breaks primary action if 008 pending
  }
}
