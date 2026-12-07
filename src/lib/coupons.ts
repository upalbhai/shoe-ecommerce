import {
  computeBagSummary,
  type CouponRecord,
  type OrderPricingSummary,
  type PricedBagLine,
} from './pricing';
import { getAdminSupabase } from './supabase';

export type CouponValidationResult =
  | {
      ok: true;
      coupon: CouponRecord;
      summary: OrderPricingSummary;
    }
  | {
      ok: false;
      error: string;
    };

export async function validateCouponForBag(params: {
  code: string;
  lines: PricedBagLine[];
  userId?: string | null;
  customerEmail?: string | null;
}): Promise<CouponValidationResult> {
  const normalizedCode = params.code.trim().toUpperCase();
  if (!normalizedCode) {
    return { ok: false, error: 'Enter a promo code first.' };
  }

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('coupons')
    .select(
      'id, code, description, discount_type, discount_value, min_order_paise, max_discount_paise, category_slug, first_order_only, usage_limit, per_user_limit, used_count, starts_at, ends_at, active',
    )
    .eq('code', normalizedCode)
    .maybeSingle();

  if (error) {
    if (error.message.includes('relation') || error.message.includes('coupons')) {
      return {
        ok: false,
        error: 'Coupons table is not enabled yet. Run migration 004 in Supabase.',
      };
    }
    return { ok: false, error: error.message };
  }

  if (!data) {
    return { ok: false, error: `Promo code "${normalizedCode}" was not found.` };
  }

  const coupon = data as CouponRecord;
  if (!coupon.active) {
    return { ok: false, error: `Promo code ${coupon.code} is inactive.` };
  }

  const now = Date.now();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) {
    return { ok: false, error: `Promo code ${coupon.code} has not started yet.` };
  }
  if (coupon.ends_at && new Date(coupon.ends_at).getTime() < now) {
    return { ok: false, error: `Promo code ${coupon.code} has expired.` };
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return { ok: false, error: `Promo code ${coupon.code} has reached its redemption limit.` };
  }

  const subtotalPaise = params.lines.reduce(
    (sum, item) => sum + item.pricePaise * item.quantity,
    0,
  );
  if (subtotalPaise < coupon.min_order_paise) {
    const minInr = Math.round(coupon.min_order_paise / 100).toLocaleString('en-IN');
    return {
      ok: false,
      error: `${coupon.code} requires a minimum bag value of ₹${minInr}.`,
    };
  }

  if (coupon.category_slug) {
    const targetCat = coupon.category_slug.trim().toLowerCase();
    const hasMatch = params.lines.some((l) => l.category.trim().toLowerCase() === targetCat);
    if (!hasMatch) {
      return {
        ok: false,
        error: `${coupon.code} applies only to ${coupon.category_slug} sneakers.`,
      };
    }
  }

  const email = params.customerEmail?.trim().toLowerCase() || null;

  if (coupon.first_order_only) {
    if (params.userId) {
      const { count } = await admin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', params.userId)
        .in('status', ['paid', 'shipped', 'delivered']);
      if ((count ?? 0) > 0) {
        return { ok: false, error: `${coupon.code} is valid on first orders only.` };
      }
    } else if (email) {
      const { count } = await admin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .ilike('customer_email', email)
        .in('status', ['paid', 'shipped', 'delivered']);
      if ((count ?? 0) > 0) {
        return { ok: false, error: `${coupon.code} is valid on first orders only.` };
      }
    }
  }

  if (coupon.per_user_limit > 0) {
    if (params.userId) {
      const { count } = await admin
        .from('coupon_redemptions')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_id', coupon.id)
        .eq('user_id', params.userId);
      if ((count ?? 0) >= coupon.per_user_limit) {
        return {
          ok: false,
          error: `You have already used ${coupon.code} the maximum number of times.`,
        };
      }
    } else if (email) {
      const { count } = await admin
        .from('coupon_redemptions')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_id', coupon.id)
        .ilike('customer_email', email);
      if ((count ?? 0) >= coupon.per_user_limit) {
        return {
          ok: false,
          error: `This email has already redeemed ${coupon.code}.`,
        };
      }
    }
  }

  const summary = computeBagSummary(params.lines, coupon);
  return { ok: true, coupon, summary };
}

/**
 * Records a paid order's coupon redemption and increments coupons.used_count idempotently.
 */
export async function recordCouponRedemption(params: {
  orderId: string;
  couponCode: string | null | undefined;
  userId?: string | null;
  customerEmail?: string | null;
  discountPaise?: number | null;
}): Promise<void> {
  const code = params.couponCode?.trim().toUpperCase();
  if (!code) return;

  const admin = getAdminSupabase();
  const { data: coupon } = await admin
    .from('coupons')
    .select('id, used_count')
    .eq('code', code)
    .maybeSingle();

  if (!coupon) return;

  const { error: insertErr } = await admin.from('coupon_redemptions').insert({
    coupon_id: coupon.id,
    order_id: params.orderId,
    user_id: params.userId ?? null,
    customer_email: params.customerEmail?.trim().toLowerCase() ?? null,
    discount_paise: Math.max(0, Math.round(Number(params.discountPaise) || 0)),
  });

  if (!insertErr) {
    await admin
      .from('coupons')
      .update({ used_count: (coupon.used_count ?? 0) + 1 })
      .eq('id', coupon.id);
  }
}
