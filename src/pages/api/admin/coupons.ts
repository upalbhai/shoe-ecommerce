import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import type { CouponDiscountType } from '../../../lib/pricing';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const COUPON_SELECT =
  'id, code, description, discount_type, discount_value, min_order_paise, max_discount_paise, category_slug, first_order_only, usage_limit, per_user_limit, used_count, starts_at, ends_at, active, created_at';

const VALID_TYPES = new Set<CouponDiscountType>(['percentage', 'fixed', 'free_shipping']);

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-coupons', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'coupons');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const q = url.searchParams.get('q')?.trim() ?? '';

  const admin = getAdminSupabase();
  let query = admin
    .from('coupons')
    .select(COUPON_SELECT, { count: 'exact' })
    .order('created_at', { ascending: false });

  if (q) query = query.or(`code.ilike.%${q}%,description.ilike.%${q}%`);

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: error.message.includes('coupons') ? 503 : 500,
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

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-coupons', limit: 40, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'coupons');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const body = await request.json();
    const code = String(body?.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const discountType = String(body?.discount_type ?? 'percentage') as CouponDiscountType;

    if (!code || !VALID_TYPES.has(discountType)) {
      return new Response(
        JSON.stringify({ error: 'Valid alphanumeric promo code and discount type required.' }),
        { status: 400 },
      );
    }

    const discountValue =
      discountType === 'free_shipping'
        ? 0
        : discountType === 'percentage'
          ? Math.max(1, Math.min(90, Math.round(Number(body?.discount_value) || 0)))
          : Math.max(100, Math.round(Number(body?.discount_value) || 0));

    const payload = {
      code,
      description: typeof body?.description === 'string' ? body.description.trim() || null : null,
      discount_type: discountType,
      discount_value: discountValue,
      min_order_paise: Math.max(0, Math.round(Number(body?.min_order_paise) || 0)),
      max_discount_paise:
        body?.max_discount_paise && Number(body.max_discount_paise) > 0
          ? Math.round(Number(body.max_discount_paise))
          : null,
      category_slug:
        typeof body?.category_slug === 'string' && body.category_slug.trim()
          ? body.category_slug.trim()
          : null,
      first_order_only: Boolean(body?.first_order_only),
      usage_limit:
        body?.usage_limit && Number(body.usage_limit) > 0 ? Math.floor(Number(body.usage_limit)) : null,
      per_user_limit: Math.max(1, Math.floor(Number(body?.per_user_limit) || 1)),
      starts_at: body?.starts_at ? new Date(String(body.starts_at)).toISOString() : null,
      ends_at: body?.ends_at ? new Date(String(body.ends_at)).toISOString() : null,
      active: typeof body?.active === 'boolean' ? body.active : true,
    };

    const admin = getAdminSupabase();
    const { data, error } = await admin.from('coupons').insert(payload).select(COUPON_SELECT).single();
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ coupon: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not create coupon' }),
      { status: 500 },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-coupons', limit: 40, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'coupons');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Coupon id required' }), { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (typeof body.code === 'string' && body.code.trim()) {
      patch.code = body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    }
    if (typeof body.description === 'string') patch.description = body.description.trim() || null;
    if (typeof body.discount_type === 'string' && VALID_TYPES.has(body.discount_type as CouponDiscountType)) {
      patch.discount_type = body.discount_type;
    }
    if (typeof body.discount_value === 'number') {
      const targetType = (patch.discount_type ?? body.discount_type) as CouponDiscountType | undefined;
      patch.discount_value =
        targetType === 'free_shipping'
          ? 0
          : targetType === 'percentage'
            ? Math.max(1, Math.min(90, Math.round(body.discount_value)))
            : Math.max(0, Math.round(body.discount_value));
    }
    if (typeof body.min_order_paise === 'number') {
      patch.min_order_paise = Math.max(0, Math.round(body.min_order_paise));
    }
    if ('max_discount_paise' in body) {
      patch.max_discount_paise =
        body.max_discount_paise && Number(body.max_discount_paise) > 0
          ? Math.round(Number(body.max_discount_paise))
          : null;
    }
    if ('category_slug' in body) {
      patch.category_slug =
        typeof body.category_slug === 'string' && body.category_slug.trim()
          ? body.category_slug.trim()
          : null;
    }
    if (typeof body.first_order_only === 'boolean') patch.first_order_only = body.first_order_only;
    if ('usage_limit' in body) {
      patch.usage_limit =
        body.usage_limit && Number(body.usage_limit) > 0 ? Math.floor(Number(body.usage_limit)) : null;
    }
    if (typeof body.per_user_limit === 'number') {
      patch.per_user_limit = Math.max(1, Math.floor(body.per_user_limit));
    }
    if ('starts_at' in body) {
      patch.starts_at = body.starts_at ? new Date(String(body.starts_at)).toISOString() : null;
    }
    if ('ends_at' in body) {
      patch.ends_at = body.ends_at ? new Date(String(body.ends_at)).toISOString() : null;
    }
    if (typeof body.active === 'boolean') patch.active = body.active;

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('coupons')
      .update(patch)
      .eq('id', id)
      .select(COUPON_SELECT)
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ coupon: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not update coupon' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-coupons', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'coupons');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  try {
    const { id } = await request.json();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Coupon id required' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    const { error } = await admin.from('coupons').delete().eq('id', String(id));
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
