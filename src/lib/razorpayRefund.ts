import { getAppSecret } from './secrets';

export interface RazorpayRefundResult {
  ok: true;
  refundId: string;
  amountPaise: number;
  status: string;
}

export interface RazorpayRefundError {
  ok: false;
  error: string;
}

/**
 * Issues a full or partial refund via Razorpay Refunds API v1.
 * Docs: POST https://api.razorpay.com/v1/payments/{payment_id}/refund
 */
export async function issueRazorpayRefund(params: {
  paymentId: string;
  amountPaise?: number;
  notes?: Record<string, string>;
}): Promise<RazorpayRefundResult | RazorpayRefundError> {
  const paymentId = params.paymentId.trim();
  if (!paymentId) {
    return { ok: false, error: 'Missing Razorpay payment ID.' };
  }

  let keyId = '';
  let keySecret = '';
  try {
    [keyId, keySecret] = await Promise.all([
      getAppSecret('RAZORPAY_KEY_ID'),
      getAppSecret('RAZORPAY_KEY_SECRET'),
    ]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Razorpay credentials are not configured.',
    };
  }

  const auth = btoa(`${keyId}:${keySecret}`);
  const payload: Record<string, unknown> = {};
  if (typeof params.amountPaise === 'number' && params.amountPaise > 0) {
    payload.amount = Math.round(params.amountPaise);
  }
  if (params.notes) {
    payload.notes = params.notes;
  }

  try {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.description || json?.error?.reason || `Razorpay error (${res.status})`;
      return { ok: false, error: msg };
    }

    return {
      ok: true,
      refundId: String(json.id || ''),
      amountPaise: Number(json.amount ?? params.amountPaise ?? 0),
      status: String(json.status || 'processed'),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error contacting Razorpay.',
    };
  }
}
