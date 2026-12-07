import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'reviews-get', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const slug = url.searchParams.get('productSlug')?.trim() ?? '';
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1);
  const limit = Math.min(25, Math.max(1, Number.parseInt(url.searchParams.get('limit') ?? '5', 10) || 5));

  if (!slug) {
    return new Response(JSON.stringify({ reviews: [], averageRating: 0, total: 0, page: 1, totalPages: 1 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const admin = getAdminSupabase();
  const [pageRes, ratingsRes] = await Promise.all([
    admin
      .from('reviews')
      .select(
        'id, product_slug, author_name, rating, title, body, verified_purchase, helpful_count, admin_reply, created_at',
        { count: 'exact' },
      )
      .eq('product_slug', slug)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .range(from, to),
    admin
      .from('reviews')
      .select('rating')
      .eq('product_slug', slug)
      .eq('status', 'approved'),
  ]);

  if (pageRes.error) {
    return new Response(JSON.stringify({ reviews: [], averageRating: 0, total: 0, page: 1, totalPages: 1 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  const reviews = pageRes.data ?? [];
  const allRatings = ratingsRes.data ?? [];
  const total = pageRes.count ?? allRatings.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const averageRating =
    allRatings.length > 0
      ? Number((allRatings.reduce((s, r) => s + Number(r.rating || 0), 0) / allRatings.length).toFixed(1))
      : 0;

  return new Response(JSON.stringify({ reviews, averageRating, total, page, totalPages }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'reviews-write', limit: 20, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();

    // Helpful vote increment
    if (body?.action === 'helpful' && body?.id) {
      const admin = getAdminSupabase();
      const { data: cur } = await admin
        .from('reviews')
        .select('helpful_count')
        .eq('id', String(body.id))
        .maybeSingle();
      if (cur) {
        const nextCount = (Number(cur.helpful_count) || 0) + 1;
        await admin
          .from('reviews')
          .update({ helpful_count: nextCount })
          .eq('id', String(body.id));
        return new Response(JSON.stringify({ ok: true, helpful_count: nextCount }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...rl.headers },
        });
      }
      return new Response(JSON.stringify({ error: 'Review not found' }), { status: 404 });
    }

    if (!locals.user) {
      return new Response(JSON.stringify({ error: 'Please sign in to submit a review.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const productSlug = String(body?.productSlug ?? '').trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating) || 0)));
    const title = String(body?.title ?? '').trim().slice(0, 120) || null;
    const reviewBody = String(body?.body ?? '').trim().slice(0, 1200);
    const authorName =
      String(body?.authorName ?? '').trim().slice(0, 60) ||
      locals.user.email?.split('@')[0] ||
      'VECTR Member';

    if (!productSlug || !reviewBody || rating < 1 || rating > 5) {
      return new Response(
        JSON.stringify({ error: 'Product, rating (1–5), and review text are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    const admin = getAdminSupabase();
    // Check if user has a paid/shipped/delivered order containing this product
    const { data: orders } = await admin
      .from('orders')
      .select('items')
      .eq('user_id', locals.user.id)
      .in('status', ['paid', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'])
      .limit(20);

    const verifiedPurchase = Boolean(
      (orders ?? []).some(
        (o) =>
          Array.isArray(o.items) &&
          o.items.some((item: { productSlug?: string }) => item.productSlug === productSlug),
      ),
    );

    const { data, error } = await admin
      .from('reviews')
      .insert({
        product_slug: productSlug,
        user_id: locals.user.id,
        author_name: authorName,
        rating,
        title,
        body: reviewBody,
        verified_purchase: verifiedPurchase,
        status: 'approved',
      })
      .select('id, product_slug, author_name, rating, title, body, verified_purchase, helpful_count, admin_reply, created_at')
      .single();

    if (error) {
      return new Response(
        JSON.stringify({
          error: error.message.includes('reviews')
            ? 'Run migration 006 in Supabase to enable product reviews.'
            : error.message,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    return new Response(JSON.stringify({ review: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Review submission failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
