import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const REVIEW_COLS =
  'id, product_slug, author_name, rating, title, body, verified_purchase, helpful_count, status, admin_reply, created_at';

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-reviews', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'reviews');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const status = url.searchParams.get('status') ?? 'all';
  const q = url.searchParams.get('q')?.trim() ?? '';

  const admin = getAdminSupabase();
  let query = admin
    .from('reviews')
    .select(REVIEW_COLS, { count: 'exact' })
    .order('created_at', { ascending: false });

  if (status !== 'all') query = query.eq('status', status);
  if (q) query = query.or(`product_slug.ilike.%${q}%,author_name.ilike.%${q}%,body.ilike.%${q}%`);

  const from = (page - 1) * limit;
  const { data, count, error } = await query.range(from, from + limit - 1);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: error.message.includes('reviews') ? 503 : 500,
    });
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
  const rl = checkRateLimit(request, { keyPrefix: 'admin-reviews', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'reviews');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) return new Response(JSON.stringify({ error: 'Review id required' }), { status: 400 });

    const patch: Record<string, unknown> = {};
    if (typeof body.status === 'string' && ['pending', 'approved', 'hidden'].includes(body.status)) {
      patch.status = body.status;
    }
    if ('admin_reply' in body) {
      patch.admin_reply = typeof body.admin_reply === 'string' ? body.admin_reply.trim() || null : null;
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('reviews')
      .update(patch)
      .eq('id', id)
      .select(REVIEW_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ review: data }), {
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

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-reviews', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'reviews');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const { id } = await request.json();
    if (!id) return new Response(JSON.stringify({ error: 'Review id required' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('reviews').delete().eq('id', String(id));
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Delete failed' }),
      { status: 500 },
    );
  }
};
