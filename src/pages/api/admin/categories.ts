import { invalidateCache } from '../../../lib/cache';
import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const DEFAULT_CATEGORIES = [
  { slug: 'training', name: 'Training', description: 'Built for gym and street grip', sort_order: 1 },
  { slug: 'running', name: 'Running', description: 'Responsive everyday cushioning', sort_order: 2 },
  { slug: 'lifestyle', name: 'Lifestyle', description: 'Clean silhouettes for daily wear', sort_order: 3 },
];

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-categories', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'categories');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const q = (url.searchParams.get('search') ?? url.searchParams.get('q'))?.trim() ?? '';

  const admin = getAdminSupabase();
  let query = admin
    .from('categories')
    .select('id, slug, name, description, sort_order, created_at', { count: 'exact' })
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (q) {
    query = query.or(`name.ilike.%${q}%,slug.ilike.%${q}%`);
  }

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const list = (data ?? []).map((c) => ({ ...c, _id: c.id, label: c.name }));
  return new Response(
    JSON.stringify({
      items: list,
      data: list,
      page,
      limit,
      total,
      totalPages,
      meta: { pagination: { page, limit, total, totalPages } },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
  );
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-categories', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'categories');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const body = await request.json();
    const admin = getAdminSupabase();

    if (body?.action === 'seed') {
      const { data, error } = await admin
        .from('categories')
        .upsert(DEFAULT_CATEGORIES, { onConflict: 'slug' })
        .select();

      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
      invalidateCache('categories'); return new Response(JSON.stringify({ items: data }), { status: 201, headers: rl.headers });
    }

    const name = String(body?.name ?? '').trim();
    const slug = String(body?.slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    const description = String(body?.description ?? '').trim();
    const sortOrder = Math.floor(Number(body?.sort_order ?? 0));

    if (!name || !slug) {
      return new Response(JSON.stringify({ error: 'Category name is required.' }), { status: 400 });
    }

    const { data, error } = await admin
      .from('categories')
      .insert({ name, slug, description, sort_order: Number.isFinite(sortOrder) ? sortOrder : 0 })
      .select()
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    invalidateCache('categories'); return new Response(JSON.stringify({ category: data }), { status: 201, headers: rl.headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Category error' }),
      { status: 500 },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-categories', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'categories');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '');
    if (!id) return new Response(JSON.stringify({ error: 'Category id required' }), { status: 400 });

    const patch: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
    if (typeof body.description === 'string') patch.description = body.description.trim();
    if (typeof body.sort_order === 'number') patch.sort_order = Math.floor(body.sort_order);

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('categories')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    invalidateCache('categories'); return new Response(JSON.stringify({ category: data }), { status: 200, headers: rl.headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Update failed' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-categories', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'categories');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const { id } = await request.json();
    if (!id) return new Response(JSON.stringify({ error: 'Category id required' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('categories').delete().eq('id', id);
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('categories'); return new Response(JSON.stringify({ ok: true }), { status: 200, headers: rl.headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Delete failed' }),
      { status: 500 },
    );
  }
};
