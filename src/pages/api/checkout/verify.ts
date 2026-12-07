import type { APIRoute } from 'astro';
import { recordCouponRedemption } from '../../../lib/coupons';
import { awardOrderLoyaltyPoints } from '../../../lib/loyalty';
import { verifyHmacSha256 } from '../../../lib/crypto';
import { decrementOrderStock, type OrderStockLine } from '../../../lib/inventory';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAppSecret } from '../../../lib/secrets';
import { getAdminSupabase } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'checkout-verify', limit: 20, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      dbOrderId,
    } = await request.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !dbOrderId) {
      return new Response(JSON.stringify({ error: 'Missing payment verification fields.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const keySecret = await getAppSecret('RAZORPAY_KEY_SECRET');
    const valid = await verifyHmacSha256(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`,
      String(razorpay_signature),
    );

    if (!valid) {
      return new Response(JSON.stringify({ error: 'Invalid payment signature.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const admin = getAdminSupabase();
    let res = await admin
      .from('orders')
      .update({
        status: 'paid',
        razorpay_payment_id,
      })
      .eq('id', dbOrderId)
      .eq('razorpay_order_id', razorpay_order_id)
      .eq('status', 'created')
      .select('id, user_id, customer_email, coupon_code, discount_paise, amount_paise, items')
      .maybeSingle();

    if (res.error?.message?.includes('column')) {
      res = (await admin
        .from('orders')
        .update({
          status: 'paid',
          razorpay_payment_id,
        })
        .eq('id', dbOrderId)
        .eq('razorpay_order_id', razorpay_order_id)
        .eq('status', 'created')
        .select('id, user_id, customer_email, items')
        .maybeSingle()) as typeof res;
    }

    if (res.error) {
      return new Response(JSON.stringify({ error: res.error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const updated = res.data;
    if (updated?.items) {
      await Promise.all([
        decrementOrderStock(updated.items as OrderStockLine[]).catch(() => {}),
        recordCouponRedemption({
          orderId: String(updated.id),
          couponCode: updated.coupon_code,
          userId: updated.user_id,
          customerEmail: updated.customer_email,
          discountPaise: updated.discount_paise,
        }).catch(() => {}),
        awardOrderLoyaltyPoints({
          userId: updated.user_id,
          orderId: String(updated.id),
          amountPaise: Number((updated as { amount_paise?: number }).amount_paise || 0),
        }).catch(() => {}),
      ]);
    }

    return new Response(
      JSON.stringify({ ok: true, redirectUrl: `/orders/${dbOrderId}` }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Verification failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
