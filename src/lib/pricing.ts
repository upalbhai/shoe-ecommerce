export const FREE_SHIPPING_THRESHOLD_PAISE = 499900; // ₹4,999
export const STANDARD_SHIPPING_PAISE = 19900; // ₹199
export const EXPRESS_SHIPPING_PAISE = 39900; // ₹399

export type DeliveryMethod = 'standard' | 'express';
export type PaymentMethod = 'razorpay' | 'cod';

export const PRODUCT_BADGES = ['New', 'Trending', 'Sale', 'Exclusive'] as const;
export type ProductBadge = (typeof PRODUCT_BADGES)[number];

export type CouponDiscountType = 'percentage' | 'fixed' | 'free_shipping';

export interface CouponRecord {
  id: string;
  code: string;
  description: string | null;
  discount_type: CouponDiscountType;
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  category_slug: string | null;
  first_order_only: boolean;
  usage_limit: number | null;
  per_user_limit: number;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  created_at?: string;
}

export interface PricedBagLine {
  productSlug: string;
  category: string;
  pricePaise: number;
  quantity: number;
}

export interface OrderPricingSummary {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  gstPaise: number;
  totalPaise: number;
  freeShippingProgressPct: number;
  amountToFreeShippingPaise: number;
}

export function getDiscountPercent(
  pricePaise: number,
  compareAtPricePaise?: number | null,
): number {
  if (!compareAtPricePaise || compareAtPricePaise <= pricePaise || compareAtPricePaise <= 0) {
    return 0;
  }
  return Math.round(((compareAtPricePaise - pricePaise) / compareAtPricePaise) * 100);
}

export function normalizeProductBadge(val: unknown): ProductBadge | null {
  const s = typeof val === 'string' ? val.trim() : '';
  return (PRODUCT_BADGES as readonly string[]).includes(s) ? (s as ProductBadge) : null;
}

export function computeShippingPaise(
  subtotalPaise: number,
  freeShippingCoupon = false,
  deliveryMethod: DeliveryMethod = 'standard',
): number {
  if (subtotalPaise <= 0) return 0;
  if (freeShippingCoupon) return 0;
  if (deliveryMethod === 'express') return EXPRESS_SHIPPING_PAISE;
  if (subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE) return 0;
  return STANDARD_SHIPPING_PAISE;
}

export function computeIncludedGstPaise(totalPaise: number): number {
  if (totalPaise <= 0) return 0;
  // Standard 12% footwear GST (HSN 6404) extracted from GST-inclusive MRP total.
  return Math.round((totalPaise * 12) / 112);
}

export function computeCouponDiscountPaise(
  coupon: Pick<CouponRecord, 'discount_type' | 'discount_value' | 'max_discount_paise'>,
  eligibleSubtotalPaise: number,
  totalSubtotalPaise: number,
  shippingPaise: number,
): number {
  if (totalSubtotalPaise <= 0 || eligibleSubtotalPaise <= 0) return 0;

  let rawDiscount = 0;
  if (coupon.discount_type === 'percentage') {
    const pct = Math.max(0, Math.min(90, Number(coupon.discount_value) || 0));
    rawDiscount = Math.round((eligibleSubtotalPaise * pct) / 100);
    if (coupon.max_discount_paise && coupon.max_discount_paise > 0) {
      rawDiscount = Math.min(rawDiscount, coupon.max_discount_paise);
    }
  } else if (coupon.discount_type === 'fixed') {
    rawDiscount = Math.max(0, Math.round(Number(coupon.discount_value) || 0));
    rawDiscount = Math.min(rawDiscount, eligibleSubtotalPaise);
  } else {
    rawDiscount = 0;
  }

  // Ensure Razorpay receives at least ₹1 (100 paise) when total order is payable online.
  const maxAllowedDiscount = Math.max(0, totalSubtotalPaise + shippingPaise - 100);
  return Math.max(0, Math.min(rawDiscount, totalSubtotalPaise, maxAllowedDiscount));
}

export function computeBagSummary(
  lines: PricedBagLine[],
  coupon?: Pick<
    CouponRecord,
    'discount_type' | 'discount_value' | 'max_discount_paise' | 'category_slug'
  > | null,
  deliveryMethod: DeliveryMethod = 'standard',
): OrderPricingSummary {
  const subtotalPaise = lines.reduce(
    (sum, item) => sum + Math.max(0, item.pricePaise) * Math.max(1, item.quantity),
    0,
  );

  const shippingPaise = computeShippingPaise(
    subtotalPaise,
    coupon?.discount_type === 'free_shipping',
    deliveryMethod,
  );

  let discountPaise = 0;
  if (coupon) {
    const catFilter = coupon.category_slug?.trim().toLowerCase() || null;
    const eligibleSubtotal = catFilter
      ? lines
          .filter((l) => l.category.trim().toLowerCase() === catFilter)
          .reduce((sum, l) => sum + Math.max(0, l.pricePaise) * Math.max(1, l.quantity), 0)
      : subtotalPaise;

    discountPaise = computeCouponDiscountPaise(
      coupon,
      eligibleSubtotal,
      subtotalPaise,
      shippingPaise,
    );
  }

  const totalPaise =
    subtotalPaise > 0 ? Math.max(100, subtotalPaise - discountPaise + shippingPaise) : 0;
  const gstPaise = computeIncludedGstPaise(totalPaise);
  const amountToFreeShippingPaise = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);
  const freeShippingProgressPct =
    subtotalPaise <= 0
      ? 0
      : Math.min(100, Math.round((subtotalPaise / FREE_SHIPPING_THRESHOLD_PAISE) * 100));

  return {
    subtotalPaise,
    discountPaise,
    shippingPaise,
    gstPaise,
    totalPaise,
    freeShippingProgressPct,
    amountToFreeShippingPaise,
  };
}
