import type { APIRoute } from 'astro';
import { getProductsBySlugs } from '../../lib/catalog';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

async function loadUserWishlist(userId: string) {
  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('wishlists')
    .select('product_slug, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    return { error: error.message, slugs: [] as string[], products: [] };
  }

  const slugs = (data ?? []).map((r) => String(r.product_slug));
  const products = slugs.length > 0 ? await getProductsBySlugs(slugs) : [];
  return { error: null, slugs, products };
}

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'wishlist-get', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  const res = await loadUserWishlist(locals.user.id);
  if (res.error) {
    return new Response(JSON.stringify({ error: res.error, slugs: [] }), {
      status: res.error.includes('wishlists') ? 503 : 500,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  return new Response(JSON.stringify({ slugs: res.slugs, products: res.products }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'wishlist-write', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  try {
    const body = await request.json();
    const rawSlugs: string[] = Array.isArray(body?.mergeSlugs)
      ? body.mergeSlugs
      : typeof body?.productSlug === 'string'
        ? [body.productSlug]
        : [];

    const cleanSlugs = Array.from(
      new Set(rawSlugs.map((s) => String(s).trim()).filter(Boolean)),
    ).slice(0, 50);

    if (cleanSlugs.length === 0) {
      const current = await loadUserWishlist(locals.user.id);
      return new Response(JSON.stringify({ slugs: current.slugs, products: current.products }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const admin = getAdminSupabase();
    const { data: foundProducts } = await admin
      .from('products')
      .select('id, slug')
      .in('slug', cleanSlugs);

    const idBySlug = new Map((foundProducts ?? []).map((p) => [String(p.slug), String(p.id)]));

    const rows = cleanSlugs.map((slug) => ({
      user_id: locals.user!.id,
      product_slug: slug,
      product_id: idBySlug.get(slug) ?? null,
    }));

    const { error } = await admin
      .from('wishlists')
      .upsert(rows, { onConflict: 'user_id,product_slug', ignoreDuplicates: true });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: error.message.includes('wishlists') ? 503 : 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const updated = await loadUserWishlist(locals.user.id);
    return new Response(JSON.stringify({ slugs: updated.slugs, products: updated.products }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Wishlist update failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'wishlist-write', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  try {
    const body = await request.json();
    const slug = String(body?.productSlug ?? '').trim();
    if (!slug) {
      return new Response(JSON.stringify({ error: 'productSlug is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const admin = getAdminSupabase();
    const { error } = await admin
      .from('wishlists')
      .delete()
      .eq('user_id', locals.user.id)
      .eq('product_slug', slug);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const updated = await loadUserWishlist(locals.user.id);
    return new Response(JSON.stringify({ slugs: updated.slugs, products: updated.products }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Wishlist delete failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
