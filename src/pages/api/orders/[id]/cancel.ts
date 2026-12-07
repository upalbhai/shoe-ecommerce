import type { APIRoute } from 'astro';
import { isAdminEmail } from '../../../../lib/admin';
import { restoreOrderStock, type OrderStockLine } from '../../../../lib/inventory';
import { appendOrderHistory, CANCELLABLE_STATUSES } from '../../../../lib/orders';
import { checkRateLimit, rateLimitResponse } from '../../../../lib/rateLimit';
import { issueRazorpayRefund } from '../../../../lib/razorpayRefund';
import { getAdminSupabase } from '../../../../lib/supabase';

export const POST: APIRoute = async ({ params, request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'order-cancel', limit: 15, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const orderId = params.id;
  if (!orderId) {
    return new Response(JSON.stringify({ error: 'Order ID required' }), { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const reason = String(body?.reason ?? 'Cancelled by customer').trim().slice(0, 300);
    const refOrderId = typeof body?.orderRef === 'string' ? body.orderRef.trim() : '';

    const admin = getAdminSupabase();
    let res = await admin
      .from('orders')
      .select(
        'id, user_id, razorpay_order_id, razorpay_payment_id, payment_method, amount_paise, status, items, status_history',
      )
      .eq('id', orderId)
      .maybeSingle();

    if (res.error?.message?.includes('column')) {
      res = (await admin
        .from('orders')
        .select('id, user_id, razorpay_order_id, razorpay_payment_id, amount_paise, status, items')
        .eq('id', orderId)
        .maybeSingle()) as typeof res;
    }

    if (res.error || !res.data) {
      return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404 });
    }

    const order = res.data as {
      id: string;
      user_id: string | null;
      razorpay_order_id: string;
      razorpay_payment_id?: string | null;
      payment_method?: string | null;
      amount_paise: number;
      status: string;
      items: unknown;
      status_history?: unknown;
    };

    const isAdmin = await isAdminEmail(locals.user?.email);
    const isOwner = Boolean(locals.user?.id && order.user_id === locals.user.id);
    const isGuestOwner = !order.user_id && refOrderId && refOrderId === order.razorpay_order_id;

    if (!isAdmin && !isOwner && !isGuestOwner) {
      return new Response(JSON.stringify({ error: 'Not authorized to cancel this order.' }), {
        status: 403,
      });
    }

    if (!CANCELLABLE_STATUSES.has(order.status)) {
      return new Response(
        JSON.stringify({
          error: `Orders in "${order.status}" status cannot be cancelled online.`,
        }),
        { status: 400 },
      );
    }

    const prevStatus = order.status;
    const nextHistory = appendOrderHistory(
      order.status_history,
      'cancelled',
      reason || 'Cancelled by customer',
    );

    let updateRes = await admin
      .from('orders')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancel_reason: reason,
        status_history: nextHistory,
      })
      .eq('id', orderId)
      .in('status', Array.from(CANCELLABLE_STATUSES))
      .select('id, status')
      .maybeSingle();

    if (updateRes.error?.message?.includes('column')) {
      updateRes = await admin
        .from('orders')
        .update({ status: 'cancelled' })
        .eq('id', orderId)
        .in('status', Array.from(CANCELLABLE_STATUSES))
        .select('id, status')
        .maybeSingle();
    }

    if (updateRes.error || !updateRes.data) {
      return new Response(
        JSON.stringify({ error: updateRes.error?.message ?? 'Order could not be cancelled.' }),
        { status: 400 },
      );
    }

    // Restore stock for stock-held states (never for unpaid `created` Razorpay intents)
    const isPrepaidStockHeld = ['paid', 'processing', 'packed'].includes(prevStatus);
    if (isPrepaidStockHeld && Array.isArray(order.items)) {
      await restoreOrderStock(order.items as OrderStockLine[]).catch(() => {});
    }

    // Attempt automatic Razorpay refund on prepaid orders with captured payment ID
    let finalStatus = 'cancelled';
    let refundId: string | null = null;
    let refundNote: string | null = null;

    if (isPrepaidStockHeld && order.razorpay_payment_id && order.payment_method !== 'cod') {
      const refRes = await issueRazorpayRefund({
        paymentId: order.razorpay_payment_id,
        amountPaise: order.amount_paise,
        notes: { order_id: orderId, reason: 'customer_cancellation' },
      });

      if (refRes.ok) {
        finalStatus = 'refunded';
        refundId = refRes.refundId || null;
        const refundedHistory = appendOrderHistory(
          nextHistory,
          'refunded',
          `Auto-refund initiated via Razorpay (${refRes.refundId})`,
        );
        await admin
          .from('orders')
          .update({
            status: 'refunded',
            refund_id: refRes.refundId || null,
            refund_amount_paise: refRes.amountPaise || order.amount_paise,
            refunded_at: new Date().toISOString(),
            status_history: refundedHistory,
          })
          .eq('id', orderId);
      } else {
        refundNote = `Cancelled; automatic Razorpay refund queued for manual review (${refRes.error}).`;
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        status: finalStatus,
        refundId,
        refundNote,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Cancellation failed' }),
      { status: 500 },
    );
  }
};
