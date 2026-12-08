import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const ALLOWED_STATUSES = new Set(['new', 'replied', 'closed']);

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-inquiries', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'inquiries');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const status = url.searchParams.get('status') ?? 'all';
  const q = url.searchParams.get('q')?.trim() ?? '';

  const admin = getAdminSupabase();
  let query = admin
    .from('inquiries')
    .select(
      'id, name, email, subject, product_slug, design_code, message, status, created_at',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false });

  if (status !== 'all' && ALLOWED_STATUSES.has(status)) {
    query = query.eq('status', status);
  }
  if (q) {
    query = query.or(
      `name.ilike.%${q}%,email.ilike.%${q}%,subject.ilike.%${q}%,design_code.ilike.%${q}%`,
    );
  }

  const from = (page - 1) * limit;
  const { data, count, error } = await query.range(from, from + limit - 1);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const total = count ?? 0;
  return new Response(
    JSON.stringify({
      items: data ?? [],
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
  );
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-inquiries', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'inquiries');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const { id, status } = await request.json();
    if (!id || !ALLOWED_STATUSES.has(status)) {
      return new Response(JSON.stringify({ error: 'Invalid inquiry id or status.' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('inquiries')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ inquiry: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Update failed' }),
      { status: 500 },
    );
  }
};
