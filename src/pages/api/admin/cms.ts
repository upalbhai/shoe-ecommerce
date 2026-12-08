import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-cms', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'cms');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('cms_pages')
    .select('slug, title, body, updated_at')
    .order('slug', { ascending: true });

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('cms_pages') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-cms', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'cms');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const slug = String(body?.slug ?? '').trim();
    const title = String(body?.title ?? '').trim();
    const content = String(body?.body ?? '').trim();

    if (!slug || !title || !content) {
      return new Response(JSON.stringify({ error: 'Slug, title, and body are required.' }), {
        status: 400,
      });
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('cms_pages')
      .upsert(
        { slug, title, body: content, updated_at: new Date().toISOString() },
        { onConflict: 'slug' },
      )
      .select('slug, title, body, updated_at')
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ page: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Save failed' }),
      { status: 500 },
    );
  }
};
