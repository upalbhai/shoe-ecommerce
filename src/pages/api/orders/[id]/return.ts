import type { APIRoute } from 'astro';
import { isAdminEmail } from '../../../../lib/admin';
import { invalidateCache } from '../../../../lib/cache';
import { appendOrderHistory } from '../../../../lib/orders';
import { checkRateLimit, rateLimitResponse } from '../../../../lib/rateLimit';
import { getAdminSupabase } from '../../../../lib/supabase';

const RETURN_WINDOW_DAYS = 14;

export const POST: APIRoute = async ({ params, request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'order-return', limit: 15, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const orderId = params.id;
  if (!orderId) {
    return new Response(JSON.stringify({ error: 'Order ID required' }), { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const reason = String(body?.reason ?? '').trim().slice(0, 400);
    const resolution = body?.resolution === 'exchange' ? 'exchange' : 'refund';
    const refOrderId = typeof body?.orderRef === 'string' ? body.orderRef.trim() : '';

    if (!reason) {
      return new Response(JSON.stringify({ error: 'Please share a reason for the return request.' }), {
        status: 400,
      });
    }

    const admin = getAdminSupabase();
    let res = await admin
      .from('orders')
      .select('id, user_id, razorpay_order_id, status, return_status, status_history, delivered_at, created_at')
      .eq('id', orderId)
      .maybeSingle();

    if (res.error?.message?.includes('column')) {
      res = (await admin
        .from('orders')
        .select('id, user_id, razorpay_order_id, status, return_status, status_history, created_at')
        .eq('id', orderId)
        .maybeSingle()) as typeof res;
    }

    if (res.error) {
      return new Response(
        JSON.stringify({
          error: res.error.message.includes('column')
            ? 'Run migration 005 to enable returns & tracking.'
            : res.error.message,
        }),
        { status: res.error.message.includes('column') ? 503 : 400 },
      );
    }

    if (!res.data) {
      return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404 });
    }

    const order = res.data as {
      id: string;
      user_id: string | null;
      razorpay_order_id: string;
      status: string;
      return_status: string | null;
      status_history?: unknown;
      delivered_at?: string | null;
      created_at: string;
    };

    const isAdmin = await isAdminEmail(locals.user?.email);
    const isOwner = Boolean(locals.user?.id && order.user_id === locals.user.id);
    const isGuestOwner = !order.user_id && refOrderId && refOrderId === order.razorpay_order_id;

    if (!isAdmin && !isOwner && !isGuestOwner) {
      return new Response(JSON.stringify({ error: 'Not authorized to request a return for this order.' }), {
        status: 403,
      });
    }

    if (order.status !== 'delivered') {
      return new Response(JSON.stringify({ error: 'Returns can only be requested after delivery.' }), {
        status: 400,
      });
    }

    if (order.return_status) {
      return new Response(JSON.stringify({ error: `Return already ${order.return_status}.` }), {
        status: 400,
      });
    }

    // Check 14-day return eligibility window
    const anchorDate = new Date(order.delivered_at || order.created_at).getTime();
    if (Date.now() - anchorDate > RETURN_WINDOW_DAYS * 86_400_000) {
      return new Response(
        JSON.stringify({ error: `The ${RETURN_WINDOW_DAYS}-day return window for this order has expired.` }),
        { status: 400 },
      );
    }

    const nextHistory = appendOrderHistory(
      order.status_history,
      'return_requested',
      `${resolution === 'exchange' ? 'Size Exchange' : 'Refund'} requested: ${reason}`,
    );

    let updateRes = await admin
      .from('orders')
      .update({
        return_status: 'requested',
        return_reason: reason,
        return_resolution: resolution,
        status_history: nextHistory,
      })
      .eq('id', orderId);

    if (updateRes.error?.message?.includes('column')) {
      updateRes = await admin
        .from('orders')
        .update({
          return_status: 'requested',
          return_reason: reason,
          status_history: nextHistory,
        })
        .eq('id', orderId);
    }

    if (updateRes.error) {
      return new Response(JSON.stringify({ error: updateRes.error.message }), { status: 400 });
    }

    invalidateCache('admin-alert-counts');

    return new Response(
      JSON.stringify({ ok: true, return_status: 'requested', return_resolution: resolution }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Return request failed' }),
      { status: 500 },
    );
  }
};
