import type { APIRoute } from 'astro';
import { getProductsBySlugs } from '../../../lib/catalog';
import { validateCouponForBag } from '../../../lib/coupons';
import { computeBagSummary, type DeliveryMethod, type PricedBagLine } from '../../../lib/pricing';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';

interface ValidateItemInput {
  productSlug?: string;
  quantity?: number;
}

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'coupon-validate', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();
    const code = String(body?.code ?? '').trim();
    const rawItems: ValidateItemInput[] = Array.isArray(body?.items) ? body.items : [];
    const email = locals.user?.email ?? (typeof body?.email === 'string' ? body.email : null);
    const deliveryMethod: DeliveryMethod =
      body?.deliveryMethod === 'express' ? 'express' : 'standard';

    if (rawItems.length === 0) {
      return new Response(JSON.stringify({ valid: false, error: 'Your bag is empty.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const slugs = rawItems.map((i) => String(i.productSlug ?? '').trim()).filter(Boolean);
    const products = await getProductsBySlugs(slugs);
    const bySlug = new Map(products.map((p) => [p.slug, p]));

    const lines: PricedBagLine[] = [];
    for (const item of rawItems) {
      const slug = String(item.productSlug ?? '').trim();
      const product = bySlug.get(slug);
      if (!product) {
        return new Response(
          JSON.stringify({ valid: false, error: `Unknown product: ${slug}` }),
          { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
        );
      }
      lines.push({
        productSlug: product.slug,
        category: product.category,
        pricePaise: product.pricePaise,
        quantity: Math.max(1, Math.min(10, Math.floor(Number(item.quantity) || 1))),
      });
    }

    const res = await validateCouponForBag({
      code,
      lines,
      userId: locals.user?.id ?? null,
      customerEmail: email,
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ valid: false, error: res.error }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const summary = computeBagSummary(lines, res.coupon, deliveryMethod);

    return new Response(
      JSON.stringify({
        valid: true,
        coupon: {
          code: res.coupon.code,
          description: res.coupon.description,
          discountType: res.coupon.discount_type,
          discountValue: res.coupon.discount_value,
          maxDiscountPaise: res.coupon.max_discount_paise,
          categorySlug: res.coupon.category_slug,
        },
        summary,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        valid: false,
        error: err instanceof Error ? err.message : 'Unable to validate promo code.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
