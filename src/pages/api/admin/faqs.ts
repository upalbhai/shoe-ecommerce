import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const FAQ_COLS = 'id, question, answer, sort_order, active, created_at';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-faqs', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'faqs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('faqs')
    .select(FAQ_COLS)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('faqs') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-faqs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'faqs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const question = String(body?.question ?? '').trim();
    const answer = String(body?.answer ?? '').trim();
    const sortOrder = Math.floor(Number(body?.sort_order) || 0);

    if (!question || !answer) {
      return new Response(JSON.stringify({ error: 'Question and answer are required.' }), {
        status: 400,
      });
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('faqs')
      .insert({ question, answer, sort_order: sortOrder, active: true })
      .select(FAQ_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ faq: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to create FAQ' }),
      { status: 500 },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-faqs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'faqs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) return new Response(JSON.stringify({ error: 'FAQ id required' }), { status: 400 });

    const patch: Record<string, unknown> = {};
    if (typeof body.question === 'string' && body.question.trim()) patch.question = body.question.trim();
    if (typeof body.answer === 'string' && body.answer.trim()) patch.answer = body.answer.trim();
    if (typeof body.sort_order === 'number') patch.sort_order = Math.floor(body.sort_order);
    if (typeof body.active === 'boolean') patch.active = body.active;

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('faqs')
      .update(patch)
      .eq('id', id)
      .select(FAQ_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ faq: data }), {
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
  const rl = checkRateLimit(request, { keyPrefix: 'admin-faqs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'faqs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const { id } = await request.json();
    if (!id) return new Response(JSON.stringify({ error: 'FAQ id required' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('faqs').delete().eq('id', String(id));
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
