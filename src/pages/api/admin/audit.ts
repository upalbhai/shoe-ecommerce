import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-audit', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'rbac');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('audit_logs')
    .select('id, actor_email, action, entity_type, entity_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('audit_logs') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};
