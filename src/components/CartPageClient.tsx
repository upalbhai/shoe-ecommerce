import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import {
  clearCart,
  readSavedCouponCode,
  removeFromCart,
  updateCartQuantity,
  useCart,
  writeSavedCouponCode,
} from '../lib/cart';
import { formatINR } from '../lib/catalog';
import { INDIAN_STATES, type AddressRecord } from '../lib/orders';
import {
  computeBagSummary,
  EXPRESS_SHIPPING_PAISE,
  type DeliveryMethod,
  type OrderPricingSummary,
  type PaymentMethod,
} from '../lib/pricing';
import AsyncSelect, { type AsyncSelectOption } from './ui/AsyncSelect';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as RazorpayWindow;
    if (win.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface AppliedCouponState {
  code: string;
  description: string | null;
  summary: OrderPricingSummary;
}

interface CartPageClientProps {
  userEmail?: string | null;
  isSignedIn?: boolean;
  initialAddresses?: AddressRecord[];
}

const STATE_OPTIONS: AsyncSelectOption[] = INDIAN_STATES.map((s) => ({
  _id: s,
  id: s,
  name: s,
  label: s,
}));

export default function CartPageClient({
  userEmail,
  isSignedIn = false,
  initialAddresses = [],
}: CartPageClientProps) {
  const { items, couponCode: savedCouponCode, hydrated } = useCart();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState(userEmail ?? '');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    initialAddresses.find((a) => a.is_default)?.id ?? initialAddresses[0]?.id ?? 'new',
  );

  // New / edited address inputs
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billName, setBillName] = useState('');
  const [billLine1, setBillLine1] = useState('');
  const [billCity, setBillCity] = useState('');
  const [billState, setBillState] = useState('Maharashtra');
  const [billPincode, setBillPincode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Delivery & Payment
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');

  // Promo Coupon
  const [promoInput, setPromoInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const localSummary = useMemo(
    () =>
      computeBagSummary(
        items.map((i) => ({
          productSlug: i.productSlug,
          category: i.category ?? '',
          pricePaise: i.pricePaise,
          quantity: i.quantity,
        })),
        null,
        deliveryMethod,
      ),
    [items, deliveryMethod],
  );

  const summary = appliedCoupon?.summary ?? localSummary;
  const mrpSavingsPaise = useMemo(
    () =>
      items.reduce((sum, i) => {
        if (i.compareAtPricePaise && i.compareAtPricePaise > i.pricePaise) {
          return sum + (i.compareAtPricePaise - i.pricePaise) * i.quantity;
        }
        return sum;
      }, 0),
    [items],
  );

  const activeShippingSnapshot = useMemo(() => {
    if (selectedAddressId !== 'new') {
      const found = initialAddresses.find((a) => a.id === selectedAddressId);
      if (found) {
        return {
          label: found.label,
          fullName: found.full_name,
          phone: found.phone,
          line1: found.line1,
          line2: found.line2 ?? undefined,
          city: found.city,
          state: found.state,
          pincode: found.pincode,
        };
      }
    }
    return {
      label: 'Home',
      fullName: fullName.trim(),
      phone: phone.trim(),
      line1: line1.trim(),
      line2: line2.trim() || undefined,
      city: city.trim(),
      state: stateName.trim(),
      pincode: pincode.trim(),
    };
  }, [
    selectedAddressId,
    initialAddresses,
    fullName,
    phone,
    line1,
    line2,
    city,
    stateName,
    pincode,
  ]);

  async function validateCode(codeToCheck: string) {
    const clean = codeToCheck.trim().toUpperCase();
    if (!clean) {
      setCouponError('Enter a promo code to apply.');
      return;
    }
    setCouponBusy(true);
    setCouponError(null);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          items: items.map((i) => ({ productSlug: i.productSlug, quantity: i.quantity })),
          email,
          deliveryMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.valid) {
        setAppliedCoupon(null);
        writeSavedCouponCode('');
        setCouponError(json.error || 'Could not apply promo code.');
        return;
      }

      setAppliedCoupon({
        code: json.coupon.code,
        description: json.coupon.description ?? null,
        summary: json.summary,
      });
      setPromoInput(json.coupon.code);
      writeSavedCouponCode(json.coupon.code);
    } catch {
      setCouponError('Unable to validate promo code right now.');
    } finally {
      setCouponBusy(false);
    }
  }

  useEffect(() => {
    if (!hydrated || items.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    const existing = savedCouponCode || readSavedCouponCode();
    if (existing) {
      void validateCode(existing);
    }
  }, [hydrated, items.length, localSummary.subtotalPaise, deliveryMethod]);

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setPromoInput('');
    setCouponError(null);
    writeSavedCouponCode('');
  }

  const idempotencyKey = useMemo(() => {
    const sig =
      items.map((i) => `${i.key}:${i.quantity}`).join('|') +
      `|${appliedCoupon?.code ?? ''}|${deliveryMethod}|${paymentMethod}|${activeShippingSnapshot.pincode}`;
    let hash = 0;
    for (let i = 0; i < sig.length; i++) hash = ((hash << 5) - hash + sig.charCodeAt(i)) | 0;
    return `vectr_${Math.abs(hash)}_${Math.floor(Date.now() / 60000)}`;
  }, [items, appliedCoupon?.code, deliveryMethod, paymentMethod, activeShippingSnapshot.pincode]);

  function validateStep2AndContinue() {
    setError(null);
    if (!email.trim()) {
      setError('Enter a receipt email address.');
      return;
    }
    const a = activeShippingSnapshot;
    if (!a.fullName || !a.phone || !a.line1 || !a.city || !a.state || !a.pincode) {
      setError('Fill out all required delivery address fields.');
      return;
    }
    setStep(3);
  }

  async function handleCheckout() {
    setBusy(true);
    setError(null);

    try {
      const a = activeShippingSnapshot;
      if (!email.trim() || !a.fullName || !a.phone || !a.line1 || !a.city || !a.state || !a.pincode) {
        setStep(2);
        throw new Error('Please complete your contact and shipping address details.');
      }

      if (paymentMethod === 'razorpay') {
        const ok = await loadRazorpayScript();
        if (!ok) throw new Error('Could not load Razorpay checkout script.');
      }

      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          email: email.trim(),
          couponCode: appliedCoupon?.code ?? null,
          shippingAddress: a,
          sameAsShipping,
          billingAddress: sameAsShipping
            ? a
            : {
                fullName: billName.trim() || a.fullName,
                phone: a.phone,
                line1: billLine1.trim() || a.line1,
                city: billCity.trim() || a.city,
                state: billState.trim() || a.state,
                pincode: billPincode.trim() || a.pincode,
              },
          saveAddress: isSignedIn && selectedAddressId === 'new' && saveAddress,
          deliveryMethod,
          deliveryInstructions,
          paymentMethod,
          idempotencyKey,
        }),
      });
      const orderData = await res.json();
      if (!res.ok) throw new Error(orderData.error || 'Could not initialize order');

      if (orderData.paymentMethod === 'cod' && orderData.redirectUrl) {
        clearCart();
        window.location.href = orderData.redirectUrl;
        return;
      }

      const RazorpayCtor = (window as RazorpayWindow).Razorpay;
      if (!RazorpayCtor) throw new Error('Razorpay SDK unavailable.');

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: 'VECTR',
        description: `Custom Sneakers (${items.length} item${items.length > 1 ? 's' : ''})`,
        order_id: orderData.orderId,
        prefill: {
          email: email.trim(),
          name: a.fullName,
          contact: a.phone,
        },
        theme: { color: '#8B1D1D' },
        handler: async (response: RazorpaySuccessResponse) => {
          const verifyRes = await fetch('/api/checkout/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...response,
              dbOrderId: orderData.dbOrderId,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(verifyData.error || 'Payment verification failed');
            setBusy(false);
            return;
          }
          clearCart();
          window.location.href = verifyData.redirectUrl;
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout error');
      setBusy(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-muted)]">
        Loading your bag...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-[var(--color-subtle)]" />
        <h2 className="font-display mt-4 text-3xl font-black text-[var(--color-ink-strong)]">
          Your bag is empty
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Customize a pair in 3D and lock in your design code.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <a href="/explore" className="btn-primary">
            Explore Sneakers
          </a>
          <a href="/wishlist" className="btn-outline">
            View Wishlist
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Guided Checkout Stepper */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs">
        {[
          { num: 1, label: '1. Review Bag' },
          { num: 2, label: '2. Contact & Address' },
          { num: 3, label: '3. Delivery & Payment' },
        ].map((s) => {
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num as 1 | 2 | 3)}
              className={`flex-1 rounded-lg px-4 py-2.5 text-center font-semibold transition ${
                active
                  ? 'bg-[var(--color-ink-strong)] text-white'
                  : completed
                    ? 'bg-white text-emerald-700'
                    : 'text-[var(--color-muted)] hover:bg-white'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* STEP 1: BAG REVIEW */}
          {step === 1 && (
            <>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-2 text-[var(--color-ink-strong)]">
                    <Truck className="h-4 w-4 text-[var(--color-primary)]" />
                    {summary.shippingPaise === 0
                      ? 'Free pan-India dispatch unlocked!'
                      : `Add ${formatINR(summary.amountToFreeShippingPaise)} more for free standard shipping (or use FREESHIP)`}
                  </span>
                  <span className="font-mono text-[var(--color-muted)]">
                    {summary.shippingPaise === 0 ? 'FREE' : `${summary.freeShippingProgressPct}%`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                  <div
                    className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300"
                    style={{
                      width: `${summary.shippingPaise === 0 ? 100 : summary.freeShippingProgressPct}%`,
                    }}
                  />
                </div>
              </div>

              <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)] bg-white px-6">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]">
                        <span
                          className="h-9 w-9 rounded-full border border-black/15"
                          style={{ backgroundColor: item.colorHex }}
                        />
                      </div>
                      <div>
                        <a
                          href={`/products/${item.productSlug}?code=${encodeURIComponent(item.designCode)}`}
                          className="font-display text-2xl font-bold text-[var(--color-ink-strong)] hover:text-[var(--color-primary)]"
                        >
                          {item.productName}
                        </a>
                        <p className="text-xs text-[var(--color-muted)]">
                          Size: {item.size} · {item.colorName}
                        </p>
                        <p className="mt-1 inline-block rounded bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-ink-strong)]">
                          {item.designCode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      <div className="flex items-center rounded-full border border-[var(--color-border)]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, -1)}
                          aria-label="Decrease quantity"
                          className="p-2 text-[var(--color-ink)] hover:text-[var(--color-ink-strong)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, 1)}
                          aria-label="Increase quantity"
                          className="p-2 text-[var(--color-ink)] hover:text-[var(--color-ink-strong)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="min-w-[84px] text-right">
                        <span className="block text-sm font-bold text-[var(--color-ink-strong)]">
                          {formatINR(item.pricePaise * item.quantity)}
                        </span>
                        {item.compareAtPricePaise && item.compareAtPricePaise > item.pricePaise && (
                          <span className="block text-[11px] text-[var(--color-muted)] line-through">
                            {formatINR(item.compareAtPricePaise * item.quantity)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        aria-label="Remove item"
                        className="text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="btn-primary px-8 py-3 text-xs"
                >
                  Continue to Address →
                </button>
              </div>
            </>
          )}

          {/* STEP 2: CONTACT & SHIPPING ADDRESS */}
          {step === 2 && (
            <div className="space-y-6 rounded-xl border border-[var(--color-border)] bg-white p-6 text-xs">
              <div>
                <h2 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                  Contact &amp; Delivery Address
                </h2>
                <p className="mt-0.5 text-[var(--color-muted)]">
                  {isSignedIn
                    ? 'Select a saved Indian address or enter a new destination.'
                    : 'Guest checkout supported — enter your contact & Indian delivery details.'}
                </p>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--color-ink-strong)]">
                  Order Confirmation Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-[var(--color-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-ink-strong)]"
                />
              </div>

              {initialAddresses.length > 0 && (
                <div className="space-y-2.5">
                  <p className="font-semibold text-[var(--color-ink-strong)]">Saved Addresses</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {initialAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`rounded-lg border p-3.5 text-left transition ${
                            active
                              ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)]'
                              : 'border-[var(--color-border)] bg-white hover:border-[var(--color-ink-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                              {addr.label}
                            </span>
                            {active && <Check className="h-4 w-4 text-[var(--color-primary)]" />}
                          </div>
                          <p className="mt-1 font-semibold text-[var(--color-ink-strong)]">
                            {addr.full_name}
                          </p>
                          <p className="mt-0.5 text-[var(--color-ink)]">
                            {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-[var(--color-muted)]">
                            +91 {addr.phone}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setSelectedAddressId('new')}
                      className={`flex flex-col items-center justify-center rounded-lg border border-dashed p-3.5 text-center font-semibold transition ${
                        selectedAddressId === 'new'
                          ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)] text-[var(--color-ink-strong)]'
                          : 'border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-ink-strong)]'
                      }`}
                    >
                      <MapPin className="mb-1 h-4 w-4" />
                      + Deliver to a New Address
                    </button>
                  </div>
                </div>
              )}

              {selectedAddressId === 'new' && (
                <div className="grid gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Full Name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Mobile Phone (10 digits)</label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Street Address</label>
                    <input
                      required
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      placeholder="House / Flat, Street, Colony"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Landmark (Optional)</label>
                    <input
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      placeholder="Apartment, Floor, Landmark"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">City</label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">6-Digit PIN Code</label>
                    <input
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="560001"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">State</label>
                    <AsyncSelect
                      pageSize={15}
                      value={{ _id: stateName, id: stateName, name: stateName, label: stateName }}
                      loadOptions={async ({ page, limit, search }) => {
                        const q = (search ?? '').toLowerCase();
                        const filtered = STATE_OPTIONS.filter((s) =>
                          s.name?.toLowerCase().includes(q),
                        );
                        const from = (page - 1) * limit;
                        return {
                          data: filtered.slice(from, from + limit),
                          meta: {
                            pagination: {
                              page,
                              limit,
                              total: filtered.length,
                              totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
                            },
                          },
                        };
                      }}
                      onChange={(opt) => {
                        if (opt && !Array.isArray(opt) && opt.name) {
                          setStateName(String(opt.name));
                        }
                      }}
                    />
                  </div>
                  {isSignedIn && (
                    <label className="inline-flex cursor-pointer items-center gap-2 sm:col-span-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(e) => setSaveAddress(e.target.checked)}
                      />
                      Save this address to my VECTR account
                    </label>
                  )}
                </div>
              )}

              <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={sameAsShipping}
                    onChange={(e) => setSameAsShipping(e.target.checked)}
                  />
                  Billing address same as shipping address
                </label>

                {!sameAsShipping && (
                  <div className="grid gap-3 rounded-lg bg-[var(--color-surface)] p-4 sm:grid-cols-2">
                    <input
                      value={billName}
                      onChange={(e) => setBillName(e.target.value)}
                      placeholder="Billing Name / Company"
                      className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 sm:col-span-2"
                    />
                    <input
                      value={billLine1}
                      onChange={(e) => setBillLine1(e.target.value)}
                      placeholder="Billing Street Address"
                      className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 sm:col-span-2"
                    />
                    <input
                      value={billCity}
                      onChange={(e) => setBillCity(e.target.value)}
                      placeholder="Billing City"
                      className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2"
                    />
                    <input
                      value={billPincode}
                      onChange={(e) => setBillPincode(e.target.value)}
                      placeholder="Billing PIN Code"
                      className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 font-mono"
                    />
                    <input
                      value={billState}
                      onChange={(e) => setBillState(e.target.value)}
                      placeholder="Billing State"
                      className="rounded-md border border-[var(--color-border)] bg-white px-3 py-2 sm:col-span-2"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-semibold">Delivery Instructions (Optional)</label>
                  <input
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Leave with security guard, call upon arrival..."
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-between border-t border-[var(--color-border)] pt-4">
                <button type="button" onClick={() => setStep(1)} className="btn-outline px-5 py-2.5 text-xs">
                  ← Back to Bag
                </button>
                <button
                  type="button"
                  onClick={validateStep2AndContinue}
                  className="btn-primary px-8 py-2.5 text-xs"
                >
                  Continue to Delivery &amp; Payment →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: DELIVERY & PAYMENT METHOD */}
          {step === 3 && (
            <div className="space-y-6 rounded-xl border border-[var(--color-border)] bg-white p-6 text-xs">
              <div>
                <h2 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                  Delivery Speed &amp; Payment
                </h2>
                <p className="mt-0.5 text-[var(--color-muted)]">
                  Shipping to <span className="font-semibold text-[var(--color-ink-strong)]">{activeShippingSnapshot.fullName}</span> · {activeShippingSnapshot.city}, {activeShippingSnapshot.pincode}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-semibold text-[var(--color-ink-strong)]">1. Select Dispatch Method</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('standard')}
                    className={`rounded-xl border p-4 text-left transition ${
                      deliveryMethod === 'standard'
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)]'
                        : 'border-[var(--color-border)] hover:border-[var(--color-ink-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-[var(--color-ink-strong)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Truck className="h-4 w-4" />
                        Standard Pan-India
                      </span>
                      <span>
                        {localSummary.subtotalPaise >= 499900 ? 'FREE' : formatINR(19900)}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--color-muted)]">Estimated delivery in 4–6 business days</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('express')}
                    className={`rounded-xl border p-4 text-left transition ${
                      deliveryMethod === 'express'
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)]'
                        : 'border-[var(--color-border)] hover:border-[var(--color-ink-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-[var(--color-ink-strong)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Zap className="h-4 w-4 text-[var(--color-primary)]" />
                        Express Air Dispatch
                      </span>
                      <span>{formatINR(EXPRESS_SHIPPING_PAISE)}</span>
                    </div>
                    <p className="mt-1 text-[var(--color-muted)]">Priority 3D Studio queue · 1–2 business days</p>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[var(--color-border)] pt-4">
                <p className="font-semibold text-[var(--color-ink-strong)]">2. Select Payment Method</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('razorpay')}
                    className={`rounded-xl border p-4 text-left transition ${
                      paymentMethod === 'razorpay'
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)]'
                        : 'border-[var(--color-border)] hover:border-[var(--color-ink-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-[var(--color-ink-strong)]">
                      <CreditCard className="h-4 w-4 text-[var(--color-primary)]" />
                      UPI, Cards, Netbanking &amp; Wallets
                    </div>
                    <p className="mt-1 text-[var(--color-muted)]">
                      Instant confirmation via Razorpay Checkout
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-xl border p-4 text-left transition ${
                      paymentMethod === 'cod'
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-surface)]'
                        : 'border-[var(--color-border)] hover:border-[var(--color-ink-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-[var(--color-ink-strong)]">
                      <Banknote className="h-4 w-4 text-emerald-700" />
                      Cash on Delivery (COD)
                    </div>
                    <p className="mt-1 text-[var(--color-muted)]">
                      Pay via cash or UPI QR when your pair arrives
                    </p>
                  </button>
                </div>
              </div>

              <div className="flex justify-between border-t border-[var(--color-border)] pt-4">
                <button type="button" onClick={() => setStep(2)} className="btn-outline px-5 py-2.5 text-xs">
                  ← Edit Address
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="sticky top-24 space-y-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-4">
          <h2 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
            Order Summary
          </h2>

          {/* Promo Coupon Input */}
          <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink-strong)]">
              <Tag className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              Promo Code
            </label>

            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                <div>
                  <p className="inline-flex items-center gap-1 font-mono font-bold text-emerald-900">
                    <Check className="h-3.5 w-3.5" />
                    {appliedCoupon.code} applied
                  </p>
                  {appliedCoupon.description && (
                    <p className="mt-0.5 text-[11px] text-emerald-700">{appliedCoupon.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  aria-label="Remove promo code"
                  className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="e.g. VECTR10"
                  className="flex-1 rounded-md border border-[var(--color-border)] bg-white px-3 py-2 font-mono text-xs uppercase outline-none focus:border-[var(--color-ink-strong)]"
                />
                <button
                  type="button"
                  disabled={couponBusy}
                  onClick={() => void validateCode(promoInput)}
                  className="rounded-md bg-[var(--color-ink-strong)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {couponBusy ? '...' : 'Apply'}
                </button>
              </div>
            )}

            {couponError && (
              <p className="text-[11px] font-medium text-[var(--color-primary)]">{couponError}</p>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--color-border)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Bag Subtotal</span>
              <span className="font-semibold text-[var(--color-ink-strong)]">
                {formatINR(summary.subtotalPaise)}
              </span>
            </div>
            {mrpSavingsPaise > 0 && (
              <div className="flex justify-between text-xs text-emerald-700">
                <span>Sale Markdown Savings</span>
                <span>-{formatINR(mrpSavingsPaise)}</span>
              </div>
            )}
            {summary.discountPaise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span className="font-semibold">-{formatINR(summary.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">
                Shipping ({deliveryMethod === 'express' ? 'Express' : 'Standard'})
              </span>
              <span className="font-semibold text-[var(--color-ink-strong)]">
                {summary.shippingPaise === 0 ? 'FREE' : formatINR(summary.shippingPaise)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[var(--color-muted)]">
              <span>Included GST (12% · HSN 6404)</span>
              <span>{formatINR(summary.gstPaise)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--color-border)] pt-3 text-base font-bold text-[var(--color-ink-strong)]">
              <span>Total Payable</span>
              <span>{formatINR(summary.totalPaise)}</span>
            </div>
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-[var(--color-primary)]">
              {error}
            </p>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => (step === 1 ? setStep(2) : validateStep2AndContinue())}
              className="btn-primary w-full py-3.5"
            >
              {step === 1 ? 'Enter Delivery Details →' : 'Review & Choose Payment →'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCheckout}
              disabled={busy}
              className="btn-primary w-full py-3.5 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy
                ? 'Processing...'
                : paymentMethod === 'cod'
                  ? `Place COD Order (${formatINR(summary.totalPaise)})`
                  : `Pay ${formatINR(summary.totalPaise)} with Razorpay`}
            </button>
          )}

          <p className="text-center text-[11px] text-[var(--color-muted)]">
            Prices, coupons &amp; inventory verified server-side.
          </p>
        </aside>
      </div>
    </div>
  );
}
