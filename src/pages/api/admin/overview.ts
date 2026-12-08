import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getSecretPreviews } from '../../../lib/secrets';
import { getAdminSupabase } from '../../../lib/supabase';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-overview', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'overview');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const admin = getAdminSupabase();
    const [ordersRes, productsRes, categoriesRes, inquiriesRes, secrets] = await Promise.all([
      admin
        .from('orders')
        .select(
          'id, customer_email, razorpay_order_id, razorpay_payment_id, status, amount_paise, items, created_at',
          { count: 'exact' },
        )
        .order('created_at', { ascending: false })
        .range(0, 9),
      admin
        .from('products')
        .select(
          'id, slug, sku, short_code, name, subtitle, category, price_paise, model_url, fallback_image, sizes, size_stock, stock_quantity, presets, featured, in_stock, created_at',
          { count: 'exact' },
        )
        .order('created_at', { ascending: true })
        .range(0, 9),
      admin
        .from('categories')
        .select('id, slug, name, description, sort_order, created_at', { count: 'exact' })
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true })
        .range(0, 9),
      admin
        .from('inquiries')
        .select('id, name, email, subject, product_slug, design_code, message, status, created_at', {
          count: 'exact',
        })
        .order('created_at', { ascending: false })
        .range(0, 9),
      getSecretPreviews([
        'RAZORPAY_KEY_ID',
        'RAZORPAY_KEY_SECRET',
        'RAZORPAY_WEBHOOK_SECRET',
        'ADMIN_EMAILS',
      ]),
    ]);

    const orders = ordersRes.data ?? [];
    const products = productsRes.data ?? [];
    const categories = categoriesRes.data ?? [];
    const inquiries = inquiriesRes.data ?? [];

    return new Response(
      JSON.stringify({
        orders,
        ordersTotal: ordersRes.count ?? orders.length,
        products,
        productsTotal: productsRes.count ?? products.length,
        categories,
        categoriesTotal: categoriesRes.count ?? categories.length,
        inquiries,
        inquiriesTotal: inquiriesRes.count ?? inquiries.length,
        secrets,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to load overview' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
