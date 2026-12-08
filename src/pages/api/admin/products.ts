import type { APIRoute } from 'astro';
import { MOCK_PRODUCTS } from '../../../data/mock';
import { requireAdmin } from '../../../lib/admin';
import { computeTotalStock, normalizeSizeStock, type SizeStockMap } from '../../../lib/inventory';
import { normalizeProductBadge } from '../../../lib/pricing';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const PRODUCT_SELECT_FULL =
  'id, slug, sku, short_code, name, subtitle, category, price_paise, compare_at_price_paise, badge, model_url, fallback_image, gallery_images, material, weight_grams, gender, sizes, size_stock, stock_quantity, presets, featured, in_stock, created_at';
const PRODUCT_SELECT_FALLBACK =
  'id, slug, sku, short_code, name, subtitle, category, price_paise, model_url, fallback_image, sizes, size_stock, stock_quantity, presets, featured, in_stock, created_at';

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-products', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'products');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const category = url.searchParams.get('category') ?? 'All';
  const q = url.searchParams.get('q')?.trim() ?? '';

  const admin = getAdminSupabase();
  const buildQuery = (cols: string) => {
    let query = admin
      .from('products')
      .select(cols, { count: 'exact' })
      .order('created_at', { ascending: true });

    if (category && category !== 'All') query = query.eq('category', category);
    if (q) query = query.or(`name.ilike.%${q}%,slug.ilike.%${q}%,sku.ilike.%${q}%`);

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    return query.range(from, to);
  };

  let res = await buildQuery(PRODUCT_SELECT_FULL);
  if (res.error?.message?.includes('column')) {
    res = (await buildQuery(PRODUCT_SELECT_FALLBACK)) as typeof res;
  }

  if (res.error) {
    return new Response(JSON.stringify({ error: res.error.message }), { status: 500 });
  }

  const total = res.count ?? 0;
  return new Response(
    JSON.stringify({
      items: res.data ?? [],
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
  );
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-products', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'products');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const admin = getAdminSupabase();

    if (body?.action === 'seed') {
      const rows = MOCK_PRODUCTS.map((p) => {
        const sizeStock = p.sizeStock ?? normalizeSizeStock(p.sizes);
        const stockQty = computeTotalStock(sizeStock);
        return {
          slug: p.slug,
          sku: p.sku ?? `VECTR-${p.shortCode}`,
          short_code: p.shortCode,
          name: p.name,
          subtitle: p.subtitle,
          category: p.category,
          price_paise: p.pricePaise,
          compare_at_price_paise: p.compareAtPricePaise ?? null,
          badge: p.badge ?? null,
          model_url: p.modelUrl,
          fallback_image: p.fallbackImage ?? '/images/kix-trainer.jpg',
          sizes: p.sizes,
          size_stock: sizeStock,
          stock_quantity: stockQty,
          presets: p.presets,
          featured: p.featured ?? false,
          in_stock: stockQty > 0,
        };
      });
      let res = await admin
        .from('products')
        .upsert(rows, { onConflict: 'slug' })
        .select(PRODUCT_SELECT_FULL);

      if (res.error?.message?.includes('column')) {
        const fallbackRows = rows.map(({ compare_at_price_paise: _c, badge: _b, ...rest }) => rest);
        res = (await admin
          .from('products')
          .upsert(fallbackRows, { onConflict: 'slug' })
          .select(PRODUCT_SELECT_FALLBACK)) as typeof res;
      }

      if (res.error) {
        return new Response(JSON.stringify({ error: res.error.message }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ products: res.data }), {
        status: 201,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const name = String(body?.name ?? '').trim();
    const slug = String(body?.slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    const shortCode = String(body?.shortCode ?? 'KX01')
      .trim()
      .toUpperCase()
      .slice(0, 6);
    const sku = String(body?.sku || `VECTR-${shortCode}`).trim().toUpperCase();
    const subtitle = String(body?.subtitle ?? '').trim();
    const category = String(body?.category ?? 'Training').trim();
    const priceInr = Number(body?.priceInr);
    const compareAtInrRaw =
      body?.compareAtPriceInr !== undefined && body?.compareAtPriceInr !== null && body?.compareAtPriceInr !== ''
        ? Number(body.compareAtPriceInr)
        : null;
    const badge = normalizeProductBadge(body?.badge);
    const modelUrl = String(body?.modelUrl ?? '/models/kix-trainer.glb').trim();
    const fallbackImage = String(body?.fallbackImage ?? '/images/kix-trainer.jpg').trim();

    if (!name || !slug || !Number.isFinite(priceInr) || priceInr <= 0) {
      return new Response(JSON.stringify({ error: 'Name, slug, and positive price are required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const pricePaise = Math.round(priceInr * 100);
    const compareAtPricePaise =
      compareAtInrRaw && Number.isFinite(compareAtInrRaw) && compareAtInrRaw > priceInr
        ? Math.round(compareAtInrRaw * 100)
        : null;

    const rawSizes =
      Array.isArray(body?.sizes) && body.sizes.length > 0
        ? (body.sizes as string[])
        : ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];
    const sizeStock = normalizeSizeStock(rawSizes, body?.sizeStock as SizeStockMap | undefined);
    const stockQty = computeTotalStock(sizeStock);
    const presets =
      Array.isArray(body?.presets) && body.presets.length > 0
        ? body.presets
        : [
            { name: 'Original', hex: '#FFFFFF' },
            { name: 'Crimson', hex: '#8B1D1D' },
            { name: 'Charcoal', hex: '#303030' },
          ];

    const insertPayload = {
      slug,
      sku,
      short_code: shortCode,
      name,
      subtitle,
      category,
      price_paise: pricePaise,
      compare_at_price_paise: compareAtPricePaise,
      badge,
      model_url: modelUrl,
      fallback_image: fallbackImage,
      sizes: rawSizes,
      size_stock: sizeStock,
      stock_quantity: stockQty,
      presets,
      featured: Boolean(body?.featured),
      in_stock: stockQty > 0,
    };

    let res = await admin
      .from('products')
      .insert(insertPayload)
      .select(PRODUCT_SELECT_FULL)
      .single();

    if (res.error?.message?.includes('column')) {
      const { compare_at_price_paise: _c, badge: _b, ...fallbackPayload } = insertPayload;
      res = (await admin
        .from('products')
        .insert(fallbackPayload)
        .select(PRODUCT_SELECT_FALLBACK)
        .single()) as typeof res;
    }

    if (res.error) {
      return new Response(JSON.stringify({ error: res.error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ product: res.data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Product action failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-products', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'products');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '');
    if (!id) {
      return new Response(JSON.stringify({ error: 'Product id required' }), { status: 400 });
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.in_stock === 'boolean') patch.in_stock = body.in_stock;
    if (typeof body.featured === 'boolean') patch.featured = body.featured;
    if (typeof body.price_paise === 'number' && body.price_paise >= 0) {
      patch.price_paise = Math.round(body.price_paise);
    }
    if ('compare_at_price_paise' in body) {
      patch.compare_at_price_paise =
        typeof body.compare_at_price_paise === 'number' && body.compare_at_price_paise > 0
          ? Math.round(body.compare_at_price_paise)
          : null;
    }
    if ('badge' in body) {
      patch.badge = normalizeProductBadge(body.badge);
    }
    if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
    if (typeof body.sku === 'string' && body.sku.trim()) patch.sku = body.sku.trim().toUpperCase();
    if (typeof body.short_code === 'string' && body.short_code.trim()) {
      patch.short_code = body.short_code.trim().toUpperCase().slice(0, 6);
    }
    if (typeof body.subtitle === 'string') patch.subtitle = body.subtitle.trim();
    if (typeof body.category === 'string' && body.category.trim()) patch.category = body.category.trim();
    if (typeof body.model_url === 'string' && body.model_url.trim()) patch.model_url = body.model_url.trim();
    if (typeof body.fallback_image === 'string' && body.fallback_image.trim()) {
      patch.fallback_image = body.fallback_image.trim();
    }
    if (Array.isArray(body.presets)) patch.presets = body.presets;
    if (Array.isArray(body.gallery_images)) patch.gallery_images = body.gallery_images;
    if (typeof body.material === 'string' && body.material.trim()) patch.material = body.material.trim();
    if (typeof body.weight_grams === 'number' && body.weight_grams > 0) patch.weight_grams = Math.round(body.weight_grams);
    if (typeof body.gender === 'string' && body.gender.trim()) patch.gender = body.gender.trim();

    if (body.size_stock && typeof body.size_stock === 'object') {
      const sizes = Array.isArray(body.sizes) ? (body.sizes as string[]) : Object.keys(body.size_stock);
      const cleanMap = normalizeSizeStock(sizes, body.size_stock as Record<string, unknown>);
      const total = computeTotalStock(cleanMap);
      patch.sizes = sizes;
      patch.size_stock = cleanMap;
      patch.stock_quantity = total;
      if (typeof body.in_stock !== 'boolean') patch.in_stock = total > 0;
    } else if (typeof body.stock_quantity === 'number' && body.stock_quantity >= 0) {
      patch.stock_quantity = Math.floor(body.stock_quantity);
      if (typeof body.in_stock !== 'boolean') patch.in_stock = patch.stock_quantity !== 0;
    }

    const admin = getAdminSupabase();
    let res = await admin
      .from('products')
      .update(patch)
      .eq('id', id)
      .select(PRODUCT_SELECT_FULL)
      .single();

    if (res.error?.message?.includes('column')) {
      const { compare_at_price_paise: _c, badge: _b, ...fallbackPatch } = patch;
      res = (await admin
        .from('products')
        .update(fallbackPatch)
        .eq('id', id)
        .select(PRODUCT_SELECT_FALLBACK)
        .single()) as typeof res;
    }

    if (res.error) {
      return new Response(JSON.stringify({ error: res.error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ product: res.data }), {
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
  const rl = checkRateLimit(request, { keyPrefix: 'admin-products', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'products');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const { id } = await request.json();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Product id required' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    const { error } = await admin.from('products').delete().eq('id', id);
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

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
