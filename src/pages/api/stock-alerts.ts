import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'stock-alert', limit: 20, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();
    const productSlug = String(body?.productSlug ?? '').trim();
    const size = String(body?.size ?? '').trim();
    const email = (locals.user?.email ?? String(body?.email ?? '')).trim().toLowerCase();

    if (!productSlug || !size || !email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Valid email, product, and size are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    const admin = getAdminSupabase();
    const { error } = await admin
      .from('stock_alerts')
      .upsert(
        { product_slug: productSlug, size, email, notified: false },
        { onConflict: 'product_slug,size,email' },
      );

    if (error) {
      return new Response(
        JSON.stringify({
          error: error.message.includes('stock_alerts')
            ? 'Run migration 007 in Supabase to enable restock alerts.'
            : error.message,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Subscription failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
