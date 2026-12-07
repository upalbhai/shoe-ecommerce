import type {
  AdminCategory,
  AdminInitialData,
  AdminInquiry,
  AdminOrder,
  AdminProduct,
  AdminTabId,
} from '../components/AdminDashboardClient';
import type { AdminReview } from '../components/AdminReviewsTab';
import type { CouponRecord } from './pricing';
import { getSecretPreviews } from './secrets';
import { getAdminSupabase } from './supabase';

export async function loadAdminTabInitialData(tab: AdminTabId): Promise<AdminInitialData> {
  const admin = getAdminSupabase();
  const base: AdminInitialData = {
    orders: [],
    ordersTotal: 0,
    products: [],
    productsTotal: 0,
    categories: [],
    categoriesTotal: 0,
    inquiries: [],
    inquiriesTotal: 0,
    coupons: [],
    couponsTotal: 0,
    reviews: [],
    reviewsTotal: 0,
    secrets: [],
    schemaWarning: null,
  };

  if (tab === 'overview' || tab === 'orders') {
    let res = await admin
      .from('orders')
      .select(
        'id, customer_email, customer_name, customer_phone, razorpay_order_id, razorpay_payment_id, status, subtotal_paise, discount_paise, shipping_paise, gst_paise, coupon_code, amount_paise, shipping_address, billing_address, delivery_method, delivery_instructions, payment_method, invoice_number, tracking_number, courier_name, tracking_url, estimated_delivery_at, cancel_reason, return_status, return_reason, return_resolution, refund_id, refund_amount_paise, refunded_at, admin_notes, status_history, items, created_at',
        { count: 'exact' },
      )
      .order('created_at', { ascending: false })
      .range(0, 9);

    if (res.error?.message?.includes('column')) {
      res = (await admin
        .from('orders')
        .select('id, customer_email, razorpay_order_id, razorpay_payment_id, status, amount_paise, items, created_at', {
          count: 'exact',
        })
        .order('created_at', { ascending: false })
        .range(0, 9)) as typeof res;
    }
    base.orders = (res.data as AdminOrder[]) ?? [];
    base.ordersTotal = res.count ?? base.orders.length;
  }

  if (tab === 'overview' || tab === 'products') {
    let res = await admin
      .from('products')
      .select(
        'id, slug, sku, short_code, name, subtitle, category, price_paise, compare_at_price_paise, badge, model_url, fallback_image, sizes, size_stock, stock_quantity, presets, featured, in_stock',
        { count: 'exact' },
      )
      .order('created_at', { ascending: true })
      .range(0, 9);

    if (res.error?.message?.includes('column')) {
      res = (await admin
        .from('products')
        .select('id, slug, sku, short_code, name, subtitle, category, price_paise, model_url, fallback_image, sizes, size_stock, stock_quantity, presets, featured, in_stock', {
          count: 'exact',
        })
        .order('created_at', { ascending: true })
        .range(0, 9)) as typeof res;
    }
    base.products = (res.data as AdminProduct[]) ?? [];
    base.productsTotal = res.count ?? base.products.length;
  }

  if (tab === 'categories' || tab === 'products') {
    const res = await admin
      .from('categories')
      .select('id, slug, name, description, sort_order', { count: 'exact' })
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .range(0, 9);
    base.categories = (res.data as AdminCategory[]) ?? [];
    base.categoriesTotal = res.count ?? base.categories.length;
  }

  if (tab === 'coupons') {
    const res = await admin
      .from('coupons')
      .select(
        'id, code, description, discount_type, discount_value, min_order_paise, max_discount_paise, category_slug, first_order_only, usage_limit, per_user_limit, used_count, starts_at, ends_at, active, created_at',
        { count: 'exact' },
      )
      .order('created_at', { ascending: false })
      .range(0, 9);
    base.coupons = (res.data as CouponRecord[]) ?? [];
    base.couponsTotal = res.count ?? base.coupons.length;
  }

  if (tab === 'reviews') {
    const res = await admin
      .from('reviews')
      .select('id, product_slug, author_name, rating, title, body, verified_purchase, helpful_count, status, admin_reply, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(0, 9);
    base.reviews = (res.data as AdminReview[]) ?? [];
    base.reviewsTotal = res.count ?? base.reviews.length;
  }

  if (tab === 'overview' || tab === 'inquiries') {
    const res = await admin
      .from('inquiries')
      .select('id, name, email, subject, product_slug, design_code, message, status, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(0, 9);
    base.inquiries = (res.data as AdminInquiry[]) ?? [];
    base.inquiriesTotal = res.count ?? base.inquiries.length;
  }

  if (tab === 'settings') {
    base.secrets = await getSecretPreviews([
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'ADMIN_EMAILS',
    ]);
  }

  return base;
}
