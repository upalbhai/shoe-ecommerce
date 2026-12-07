import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { recordAdminAudit } from '../../../lib/audit';
import { invalidateCache } from '../../../lib/cache';
import { restoreOrderStock, type OrderStockLine } from '../../../lib/inventory';
import { appendOrderHistory, ORDER_STATUS_SET } from '../../../lib/orders';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { issueRazorpayRefund } from '../../../lib/razorpayRefund';
import { getAdminSupabase } from '../../../lib/supabase';

const ORDER_FULL_SELECT =
  'id, customer_email, customer_name, customer_phone, razorpay_order_id, razorpay_payment_id, status, subtotal_paise, discount_paise, shipping_paise, gst_paise, coupon_code, amount_paise, shipping_address, billing_address, delivery_method, delivery_instructions, payment_method, invoice_number, tracking_number, courier_name, tracking_url, estimated_delivery_at, cancel_reason, return_status, return_reason, return_resolution, refund_id, refund_amount_paise, refunded_at, admin_notes, status_history, items, created_at';
const ORDER_LEGACY_V2_SELECT =
  'id, customer_email, customer_name, customer_phone, razorpay_order_id, razorpay_payment_id, status, subtotal_paise, discount_paise, shipping_paise, gst_paise, coupon_code, amount_paise, shipping_address, billing_address, delivery_method, delivery_instructions, payment_method, invoice_number, tracking_number, courier_name, tracking_url, estimated_delivery_at, cancel_reason, return_status, return_reason, admin_notes, status_history, items, created_at';
const ORDER_FALLBACK_SELECT =
  'id, customer_email, razorpay_order_id, razorpay_payment_id, status, subtotal_paise, discount_paise, shipping_paise, coupon_code, amount_paise, items, created_at';

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-orders', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'orders');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });
  }

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('limit') ?? 10))));
  const status = url.searchParams.get('status') ?? 'all';
  const returnStatus = url.searchParams.get('returnStatus') ?? 'all';
  const q = url.searchParams.get('q')?.trim() ?? '';

  const admin = getAdminSupabase();

  const buildQuery = (cols: string, fullSearch: boolean) => {
    let query = admin
      .from('orders')
      .select(cols, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (status !== 'all' && ORDER_STATUS_SET.has(status)) {
      query = query.eq('status', status);
    }
    if (fullSearch && returnStatus !== 'all') {
      if (returnStatus === 'any') {
        query = query.not('return_status', 'is', null).neq('return_status', '');
      } else {
        query = query.eq('return_status', returnStatus);
      }
    }
    if (q) {
      query = query.or(
        fullSearch
          ? `razorpay_order_id.ilike.%${q}%,customer_email.ilike.%${q}%,invoice_number.ilike.%${q}%,tracking_number.ilike.%${q}%`
          : `razorpay_order_id.ilike.%${q}%,customer_email.ilike.%${q}%`,
      );
    }
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    return query.range(from, to);
  };

  let res = await buildQuery(ORDER_FULL_SELECT, true);
  if (res.error?.message?.includes('column')) {
    res = (await buildQuery(ORDER_LEGACY_V2_SELECT, true)) as typeof res;
  }
  if (res.error?.message?.includes('column')) {
    res = (await buildQuery(ORDER_FALLBACK_SELECT, false)) as typeof res;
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

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-orders', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'orders');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Order id required' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    let curRes = await admin
      .from('orders')
      .select(
        'id, status, items, status_history, razorpay_payment_id, payment_method, amount_paise, return_status, refund_id',
      )
      .eq('id', id)
      .single();

    if (curRes.error?.message?.includes('column')) {
      curRes = (await admin
        .from('orders')
        .select('id, status, items, status_history, razorpay_payment_id, amount_paise, return_status')
        .eq('id', id)
        .single()) as typeof curRes;
    }

    if (curRes.error || !curRes.data) {
      return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404 });
    }

    const current = curRes.data as {
      id: string;
      status: string;
      items: unknown;
      status_history?: unknown;
      razorpay_payment_id?: string | null;
      payment_method?: string | null;
      amount_paise: number;
      return_status?: string | null;
      refund_id?: string | null;
    };

    const patch: Record<string, unknown> = {};
    let history = current.status_history;
    let nextStatus: string | undefined;

    // 1. Dedicated 1-click Refund Workflow (`action: 'issue_refund'`)
    if (body?.action === 'issue_refund') {
      if (current.status === 'refunded' && current.refund_id) {
        return new Response(JSON.stringify({ error: `Order already refunded (${current.refund_id}).` }), {
          status: 400,
        });
      }

      const requestedAmount = Number(body?.refund_amount_paise);
      const refundAmountPaise =
        Number.isFinite(requestedAmount) && requestedAmount > 0 && requestedAmount <= current.amount_paise
          ? Math.round(requestedAmount)
          : current.amount_paise;

      const forceManual = Boolean(body?.force_manual_refund);
      let refundId = typeof body?.manual_refund_ref === 'string' && body.manual_refund_ref.trim()
        ? body.manual_refund_ref.trim()
        : `MANUAL-RFND-${current.id.slice(0, 6).toUpperCase()}`;

      if (!forceManual && current.razorpay_payment_id && current.payment_method !== 'cod') {
        const refRes = await issueRazorpayRefund({
          paymentId: current.razorpay_payment_id,
          amountPaise: refundAmountPaise,
          notes: { order_id: current.id, actor: guard.email },
        });
        if (!refRes.ok) {
          return new Response(
            JSON.stringify({
              error: `Razorpay refund failed: ${refRes.error}`,
              canFallbackManual: true,
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } },
          );
        }
        refundId = refRes.refundId || refundId;
      }

      nextStatus = 'refunded';
      patch.status = 'refunded';
      patch.return_status = current.return_status ? 'completed' : current.return_status;
      patch.refund_id = refundId;
      patch.refund_amount_paise = refundAmountPaise;
      patch.refunded_at = new Date().toISOString();
      history = appendOrderHistory(
        history,
        'refunded',
        `Refund processed (${refundId}) by ${guard.email}`,
      );
      patch.status_history = history;
    } else if (typeof body.status === 'string') {
      const targetStatus = body.status;
      if (!ORDER_STATUS_SET.has(targetStatus)) {
        return new Response(JSON.stringify({ error: 'Invalid order status' }), { status: 400 });
      }
      nextStatus = targetStatus;
      patch.status = targetStatus;
      if (targetStatus === 'cancelled') patch.cancelled_at = new Date().toISOString();
      if (targetStatus === 'delivered') patch.delivered_at = new Date().toISOString();
      if (targetStatus !== current.status) {
        history = appendOrderHistory(
          history,
          targetStatus,
          typeof body.note === 'string' && body.note.trim() ? body.note.trim() : 'Updated by Admin',
        );
        patch.status_history = history;
      }
    }

    if ('courier_name' in body) {
      patch.courier_name = typeof body.courier_name === 'string' ? body.courier_name.trim() || null : null;
    }
    if ('tracking_number' in body) {
      patch.tracking_number =
        typeof body.tracking_number === 'string' ? body.tracking_number.trim() || null : null;
    }
    if ('tracking_url' in body) {
      patch.tracking_url = typeof body.tracking_url === 'string' ? body.tracking_url.trim() || null : null;
    }
    if ('estimated_delivery_at' in body) {
      patch.estimated_delivery_at = body.estimated_delivery_at
        ? new Date(String(body.estimated_delivery_at)).toISOString()
        : null;
    }
    if ('admin_notes' in body) {
      patch.admin_notes = typeof body.admin_notes === 'string' ? body.admin_notes.trim() || null : null;
    }
    if ('return_status' in body && body?.action !== 'issue_refund') {
      const nextRet = typeof body.return_status === 'string' ? body.return_status.trim() || null : null;
      patch.return_status = nextRet;
      if (nextRet && nextRet !== current.return_status) {
        history = appendOrderHistory(
          history,
          `return_${nextRet}`,
          typeof body.note === 'string' && body.note.trim()
            ? body.note.trim()
            : `Return ${nextRet} by ${guard.email}`,
        );
        patch.status_history = history;
      }
      if (nextRet === 'completed' && current.status !== 'refunded' && current.status !== 'returned') {
        nextStatus = 'returned';
        patch.status = 'returned';
      }
    }

    let updateRes = await admin
      .from('orders')
      .update(patch)
      .eq('id', id)
      .select(ORDER_FULL_SELECT)
      .single();

    if (updateRes.error?.message?.includes('column')) {
      const fallbackPatch = { ...patch };
      delete fallbackPatch.delivered_at;
      delete fallbackPatch.refund_id;
      delete fallbackPatch.refund_amount_paise;
      delete fallbackPatch.refunded_at;
      updateRes = (await admin
        .from('orders')
        .update(fallbackPatch)
        .eq('id', id)
        .select(ORDER_LEGACY_V2_SELECT)
        .single()) as typeof updateRes;
    }

    if (updateRes.error?.message?.includes('column')) {
      const safePatch = nextStatus ? { status: nextStatus } : {};
      updateRes = (await admin
        .from('orders')
        .update(safePatch)
        .eq('id', id)
        .select(ORDER_FALLBACK_SELECT)
        .single()) as typeof updateRes;
    }

    if (updateRes.error) {
      return new Response(JSON.stringify({ error: updateRes.error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Restore stock when transitioning from a stock-held state into cancelled/returned/refunded.
    const stockHeldStates = new Set([
      'paid',
      'processing',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
    ]);
    if (
      nextStatus &&
      (nextStatus === 'cancelled' || nextStatus === 'returned' || nextStatus === 'refunded') &&
      stockHeldStates.has(current.status) &&
      Array.isArray(current.items)
    ) {
      await restoreOrderStock(current.items as OrderStockLine[]).catch(() => {});
    }

    await recordAdminAudit({
      actorEmail: guard.email,
      action: body?.action === 'issue_refund' ? 'issue_refund' : 'update_order',
      entityType: 'order',
      entityId: id,
      details: {
        status: nextStatus ?? current.status,
        return_status: patch.return_status ?? current.return_status,
        refund_id: patch.refund_id,
      },
    });

    invalidateCache('admin-alert-counts');
    return new Response(JSON.stringify({ order: updateRes.data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Order update failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
