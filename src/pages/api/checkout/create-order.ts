import type { APIRoute } from 'astro';
import Razorpay from 'razorpay';
import { getProductsBySlugs } from '../../../lib/catalog';
import { recordCouponRedemption, validateCouponForBag } from '../../../lib/coupons';
import { decrementOrderStock, type OrderStockLine } from '../../../lib/inventory';
import {
  appendOrderHistory,
  generateInvoiceNumber,
  isValidIndianPhone,
  isValidIndianPincode,
  normalizeIndianPhone,
  type AddressSnapshot,
} from '../../../lib/orders';
import {
  computeBagSummary,
  type DeliveryMethod,
  type PaymentMethod,
  type PricedBagLine,
} from '../../../lib/pricing';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAppSecret } from '../../../lib/secrets';
import { getAdminSupabase } from '../../../lib/supabase';

interface CheckoutItemInput {
  productSlug: string;
  size: string;
  designCode: string;
  colorName: string;
  colorHex: string;
  quantity: number;
}

function cleanAddress(raw: unknown): AddressSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const fullName = String(r.fullName ?? r.full_name ?? '').trim();
  const phone = String(r.phone ?? '').trim();
  const line1 = String(r.line1 ?? '').trim();
  const line2 = String(r.line2 ?? '').trim();
  const city = String(r.city ?? '').trim();
  const state = String(r.state ?? '').trim();
  const pincode = String(r.pincode ?? '').trim();
  const label = String(r.label ?? 'Home').trim();
  if (!fullName || !phone || !line1 || !city || !state || !pincode) return null;
  return {
    label,
    fullName,
    phone: normalizeIndianPhone(phone),
    line1,
    ...(line2 ? { line2 } : {}),
    city,
    state,
    pincode,
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'checkout-create', limit: 15, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();
    const items: CheckoutItemInput[] = Array.isArray(body?.items) ? body.items : [];
    const customerEmail: string | null =
      locals.user?.email ?? (typeof body?.email === 'string' ? body.email.trim() || null : null);
    const requestedCouponCode: string =
      typeof body?.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
    const deliveryMethod: DeliveryMethod =
      body?.deliveryMethod === 'express' ? 'express' : 'standard';
    const paymentMethod: PaymentMethod = body?.paymentMethod === 'cod' ? 'cod' : 'razorpay';
    const deliveryInstructions =
      typeof body?.deliveryInstructions === 'string'
        ? body.deliveryInstructions.trim().slice(0, 300) || null
        : null;
    const idempotencyKey: string | null =
      typeof body?.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim().slice(0, 80)
        : null;

    if (items.length === 0) {
      return new Response(JSON.stringify({ error: 'Your bag is empty.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const shippingAddress = cleanAddress(body?.shippingAddress);
    if (!shippingAddress) {
      return new Response(
        JSON.stringify({ error: 'Complete shipping address (name, phone, address, city, state, PIN) is required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }
    if (!isValidIndianPhone(shippingAddress.phone)) {
      return new Response(JSON.stringify({ error: 'Enter a valid 10-digit Indian phone number.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }
    if (!isValidIndianPincode(shippingAddress.pincode)) {
      return new Response(JSON.stringify({ error: 'Enter a valid 6-digit Indian PIN code.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const billingAddress = body?.sameAsShipping === false
      ? cleanAddress(body?.billingAddress) ?? shippingAddress
      : shippingAddress;

    const admin = getAdminSupabase();
    const [keyId, keySecret] =
      paymentMethod === 'razorpay'
        ? await Promise.all([
            getAppSecret('RAZORPAY_KEY_ID'),
            getAppSecret('RAZORPAY_KEY_SECRET'),
          ])
        : ['', ''];

    if (idempotencyKey) {
      const { data: existing } = await admin
        .from('orders')
        .select('id, razorpay_order_id, amount_paise, status, payment_method')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();

      if (existing) {
        if (existing.payment_method === 'cod' || existing.status === 'processing') {
          return new Response(
            JSON.stringify({
              ok: true,
              paymentMethod: 'cod',
              dbOrderId: existing.id,
              amountPaise: existing.amount_paise,
              redirectUrl: `/orders/${existing.id}`,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
          );
        }
        if (existing.status === 'created') {
          return new Response(
            JSON.stringify({
              paymentMethod: 'razorpay',
              orderId: existing.razorpay_order_id,
              dbOrderId: existing.id,
              amountPaise: existing.amount_paise,
              currency: 'INR',
              keyId,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
          );
        }
      }
    }

    const slugs = items.map((i) => String(i.productSlug ?? '').trim()).filter(Boolean);
    const products = await getProductsBySlugs(slugs);
    const productMap = new Map(products.map((p) => [p.slug, p]));

    const pricedLines: PricedBagLine[] = [];
    const verifiedItems = [];

    for (const item of items) {
      const product = productMap.get(item.productSlug);
      if (!product || !product.inStock) {
        return new Response(
          JSON.stringify({ error: `Product unavailable: ${item.productSlug}` }),
          { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
        );
      }
      const qty = Math.max(1, Math.min(10, Math.floor(Number(item.quantity) || 1)));
      const size = String(item.size || 'UK 8');
      const available = product.sizeStock?.[size] ?? product.stockQuantity;
      if (available < qty) {
        return new Response(
          JSON.stringify({
            error: `Only ${available} left for ${product.name} (${size}).`,
          }),
          { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
        );
      }

      pricedLines.push({
        productSlug: product.slug,
        category: product.category,
        pricePaise: product.pricePaise,
        quantity: qty,
      });

      verifiedItems.push({
        productSlug: product.slug,
        productName: product.name,
        sku: product.sku,
        pricePaise: product.pricePaise,
        size,
        designCode: String(item.designCode || ''),
        colorName: String(item.colorName || ''),
        colorHex: String(item.colorHex || '#FFFFFF'),
        quantity: qty,
      });
    }

    let appliedCouponCode: string | null = null;
    let appliedCoupon = null;

    if (requestedCouponCode) {
      const couponRes = await validateCouponForBag({
        code: requestedCouponCode,
        lines: pricedLines,
        userId: locals.user?.id ?? null,
        customerEmail,
      });
      if (!couponRes.ok) {
        return new Response(JSON.stringify({ error: couponRes.error }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...rl.headers },
        });
      }
      appliedCouponCode = couponRes.coupon.code;
      appliedCoupon = couponRes.coupon;
    }

    const summary = computeBagSummary(pricedLines, appliedCoupon, deliveryMethod);
    const invoiceNumber = generateInvoiceNumber();

    // Optionally persist new address to member's saved addresses
    if (locals.user && body?.saveAddress === true) {
      try {
        await admin.from('addresses').insert({
          user_id: locals.user.id,
          label: shippingAddress.label || 'Home',
          full_name: shippingAddress.fullName,
          phone: shippingAddress.phone,
          line1: shippingAddress.line1,
          line2: shippingAddress.line2 ?? null,
          city: shippingAddress.city,
          state: shippingAddress.state,
          pincode: shippingAddress.pincode,
          is_default: false,
        });
      } catch {
        // Ignore if addresses table pending
      }
    }

    const etaDays = deliveryMethod === 'express' ? 2 : 5;
    const estimatedDelivery = new Date(Date.now() + etaDays * 86_400_000).toISOString();

    if (paymentMethod === 'cod') {
      const codRef = `cod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const history = appendOrderHistory([], 'processing', 'Cash on Delivery order confirmed');

      let insertRes = await admin
        .from('orders')
        .insert({
          user_id: locals.user?.id ?? null,
          customer_email: customerEmail,
          customer_name: shippingAddress.fullName,
          customer_phone: shippingAddress.phone,
          idempotency_key: idempotencyKey,
          razorpay_order_id: codRef,
          status: 'processing',
          subtotal_paise: summary.subtotalPaise,
          discount_paise: summary.discountPaise,
          shipping_paise: summary.shippingPaise,
          gst_paise: summary.gstPaise,
          coupon_code: appliedCouponCode,
          amount_paise: summary.totalPaise,
          shipping_address: shippingAddress,
          billing_address: billingAddress,
          delivery_method: deliveryMethod,
          delivery_instructions: deliveryInstructions,
          payment_method: 'cod',
          invoice_number: invoiceNumber,
          estimated_delivery_at: estimatedDelivery,
          status_history: history,
          items: verifiedItems,
        })
        .select('id')
        .single();

      if (insertRes.error?.message?.includes('column')) {
        insertRes = await admin
          .from('orders')
          .insert({
            user_id: locals.user?.id ?? null,
            customer_email: customerEmail,
            idempotency_key: idempotencyKey,
            razorpay_order_id: codRef,
            status: 'processing',
            subtotal_paise: summary.subtotalPaise,
            discount_paise: summary.discountPaise,
            shipping_paise: summary.shippingPaise,
            coupon_code: appliedCouponCode,
            amount_paise: summary.totalPaise,
            items: verifiedItems,
          })
          .select('id')
          .single();
      }

      if (insertRes.error || !insertRes.data) {
        return new Response(
          JSON.stringify({ error: insertRes.error?.message ?? 'Could not save order' }),
          { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
        );
      }

      await Promise.all([
        decrementOrderStock(verifiedItems as OrderStockLine[]).catch(() => {}),
        recordCouponRedemption({
          orderId: insertRes.data.id,
          couponCode: appliedCouponCode,
          userId: locals.user?.id ?? null,
          customerEmail,
          discountPaise: summary.discountPaise,
        }).catch(() => {}),
      ]);

      return new Response(
        JSON.stringify({
          ok: true,
          paymentMethod: 'cod',
          dbOrderId: insertRes.data.id,
          amountPaise: summary.totalPaise,
          redirectUrl: `/orders/${insertRes.data.id}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const receipt = `vectr_${Date.now()}`;
    const rzpOrder = await razorpay.orders.create({
      amount: summary.totalPaise,
      currency: 'INR',
      receipt,
    });

    const history = appendOrderHistory([], 'created', 'Awaiting Razorpay payment confirmation');

    let insertRes = await admin
      .from('orders')
      .insert({
        user_id: locals.user?.id ?? null,
        customer_email: customerEmail,
        customer_name: shippingAddress.fullName,
        customer_phone: shippingAddress.phone,
        idempotency_key: idempotencyKey,
        razorpay_order_id: rzpOrder.id,
        status: 'created',
        subtotal_paise: summary.subtotalPaise,
        discount_paise: summary.discountPaise,
        shipping_paise: summary.shippingPaise,
        gst_paise: summary.gstPaise,
        coupon_code: appliedCouponCode,
        amount_paise: summary.totalPaise,
        shipping_address: shippingAddress,
        billing_address: billingAddress,
        delivery_method: deliveryMethod,
        delivery_instructions: deliveryInstructions,
        payment_method: 'razorpay',
        invoice_number: invoiceNumber,
        estimated_delivery_at: estimatedDelivery,
        status_history: history,
        items: verifiedItems,
      })
      .select('id')
      .single();

    if (insertRes.error?.message?.includes('column')) {
      insertRes = await admin
        .from('orders')
        .insert({
          user_id: locals.user?.id ?? null,
          customer_email: customerEmail,
          idempotency_key: idempotencyKey,
          razorpay_order_id: rzpOrder.id,
          status: 'created',
          subtotal_paise: summary.subtotalPaise,
          discount_paise: summary.discountPaise,
          shipping_paise: summary.shippingPaise,
          coupon_code: appliedCouponCode,
          amount_paise: summary.totalPaise,
          items: verifiedItems,
        })
        .select('id')
        .single();
    }

    if (insertRes.error || !insertRes.data) {
      return new Response(
        JSON.stringify({ error: insertRes.error?.message ?? 'Could not save order' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    return new Response(
      JSON.stringify({
        paymentMethod: 'razorpay',
        orderId: rzpOrder.id,
        dbOrderId: insertRes.data.id,
        amountPaise: summary.totalPaise,
        subtotalPaise: summary.subtotalPaise,
        discountPaise: summary.discountPaise,
        shippingPaise: summary.shippingPaise,
        gstPaise: summary.gstPaise,
        couponCode: appliedCouponCode,
        currency: 'INR',
        keyId,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error:
          err instanceof Error
            ? err.message
            : typeof err === 'object' &&
                err !== null &&
                'error' in err &&
                typeof (err as { error?: { description?: string } }).error?.description === 'string'
              ? `Razorpay: ${(err as { error: { description: string } }).error.description}`
              : 'Checkout initialization failed',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
