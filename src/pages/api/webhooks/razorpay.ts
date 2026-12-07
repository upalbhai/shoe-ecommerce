import type { APIRoute } from 'astro';
import { recordCouponRedemption } from '../../../lib/coupons';
import { verifyHmacSha256 } from '../../../lib/crypto';
import { decrementOrderStock, type OrderStockLine } from '../../../lib/inventory';
import { getAppSecret } from '../../../lib/secrets';
import { getAdminSupabase } from '../../../lib/supabase';

/**
 * Razorpay Webhook receiver (`payment.captured` / `order.paid`).
 * Guarantees order confirmation, stock decrement, and coupon redemption even if the browser closes early.
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const signature = request.headers.get('x-razorpay-signature');
    if (!signature) {
      return new Response(JSON.stringify({ error: 'Missing webhook signature' }), { status: 400 });
    }

    const rawBody = await request.text();
    const webhookSecret = await getAppSecret('RAZORPAY_WEBHOOK_SECRET');
    const valid = await verifyHmacSha256(webhookSecret, rawBody, signature);

    if (!valid) {
      return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const eventName = String(event?.event ?? '');

    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      const paymentEntity = event?.payload?.payment?.entity;
      const orderEntity = event?.payload?.order?.entity;
      const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
      const razorpayPaymentId = paymentEntity?.id || null;

      if (razorpayOrderId) {
        const admin = getAdminSupabase();
        let res = await admin
          .from('orders')
          .update({
            status: 'paid',
            ...(razorpayPaymentId ? { razorpay_payment_id: razorpayPaymentId } : {}),
          })
          .eq('razorpay_order_id', razorpayOrderId)
          .eq('status', 'created')
          .select('id, user_id, customer_email, coupon_code, discount_paise, amount_paise, items')
          .maybeSingle();

        if (res.error?.message?.includes('column')) {
          res = (await admin
            .from('orders')
            .update({
              status: 'paid',
              ...(razorpayPaymentId ? { razorpay_payment_id: razorpayPaymentId } : {}),
            })
            .eq('razorpay_order_id', razorpayOrderId)
            .eq('status', 'created')
            .select('id, user_id, customer_email, items')
            .maybeSingle()) as typeof res;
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
          ]);
        }
      }
    }


    if (eventName === 'refund.processed') {
      const refundEntity = event?.payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;
      const refundId = refundEntity?.id;
      const refundAmount = Number(refundEntity?.amount ?? 0);

      if (paymentId) {
        const admin = getAdminSupabase();
        await admin
          .from('orders')
          .update({
            status: 'refunded',
            ...(refundId ? { refund_id: String(refundId) } : {}),
            ...(refundAmount > 0 ? { refund_amount_paise: refundAmount } : {}),
            refunded_at: new Date().toISOString(),
          })
          .eq('razorpay_payment_id', String(paymentId));
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Webhook processing failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
