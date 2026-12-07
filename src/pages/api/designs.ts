import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getServerSupabase } from '../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'designs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Please sign in first.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { productSlug, productName, designCode, colors } = await request.json();
    if (!productSlug || !productName || !designCode) {
      return new Response(JSON.stringify({ error: 'Missing design details.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const supabase = getServerSupabase(request, cookies);
    const { data, error } = await supabase
      .from('saved_designs')
      .insert({
        user_id: locals.user.id,
        product_slug: productSlug,
        product_name: productName,
        design_code: designCode,
        colors: colors ?? {},
      })
      .select()
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ design: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save design' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const DELETE: APIRoute = async ({ request, cookies, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'designs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  try {
    const { id } = await request.json();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Design id required' }), { status: 400 });
    }

    const supabase = getServerSupabase(request, cookies);
    const { error } = await supabase
      .from('saved_designs')
      .delete()
      .eq('id', id)
      .eq('user_id', locals.user.id);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: rl.headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Delete failed' }),
      { status: 500 },
    );
  }
};
