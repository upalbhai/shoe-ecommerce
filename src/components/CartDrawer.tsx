import { useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { removeFromCart, updateCartQuantity, useCart } from '../lib/cart';
import { formatINR } from '../lib/catalog';
import { computeBagSummary } from '../lib/pricing';

export default function CartDrawer() {
  const [open, setOpen] = useState(false);
  const { items, count } = useCart();

  const summary = computeBagSummary(
    items.map((i) => ({
      productSlug: i.productSlug,
      category: i.category ?? '',
      pricePaise: i.pricePaise,
      quantity: i.quantity,
    })),
    null,
  );

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('vectr:cart-drawer-open', onOpen);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('vectr:cart-drawer-open', onOpen);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  if (!open) return null;

  return (
    <div className="vectr-fade-in fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={() => setOpen(false)} aria-hidden="true" />
      <aside
        role="dialog"
        aria-label="Shopping Bag"
        className="vectr-slide-in-right relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[var(--color-ink-strong)]" />
            <h2 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
              Your Bag ({count})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close bag"
            className="rounded-full p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[var(--color-ink-strong)]">
                <Truck className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                {summary.amountToFreeShippingPaise === 0
                  ? 'Free pan-India dispatch unlocked!'
                  : `Add ${formatINR(summary.amountToFreeShippingPaise)} more for Free Dispatch`}
              </span>
              <span className="font-mono text-[var(--color-muted)]">
                {summary.freeShippingProgressPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
              <div
                className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300"
                style={{ width: `${summary.freeShippingProgressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <ShoppingBag className="h-10 w-10 text-[var(--color-subtle)]" />
              <p className="text-sm text-[var(--color-muted)]">Your bag is empty.</p>
              <a href="/explore" onClick={() => setOpen(false)} className="btn-dark text-xs">
                Explore Sneakers
              </a>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {items.map((item) => (
                <li key={item.key} className="flex gap-4 py-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]"
                    title={item.colorName}
                  >
                    <span
                      className="h-7 w-7 rounded-full border border-black/15"
                      style={{ backgroundColor: item.colorHex }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={`/products/${item.productSlug}?code=${encodeURIComponent(item.designCode)}`}
                        className="font-display text-lg font-bold text-[var(--color-ink-strong)] hover:text-[var(--color-primary)]"
                      >
                        {item.productName}
                      </a>
                      <div className="text-right">
                        <span className="block text-sm font-semibold text-[var(--color-ink-strong)]">
                          {formatINR(item.pricePaise * item.quantity)}
                        </span>
                        {item.compareAtPricePaise && item.compareAtPricePaise > item.pricePaise && (
                          <span className="block text-[11px] text-[var(--color-muted)] line-through">
                            {formatINR(item.compareAtPricePaise * item.quantity)}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      Size: {item.size} · {item.colorName}
                    </p>
                    <p className="mt-1 inline-block rounded bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-ink)]">
                      {item.designCode}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-[var(--color-border)]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, -1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[var(--color-ink)] hover:text-[var(--color-ink-strong)]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-[var(--color-ink)] hover:text-[var(--color-ink-strong)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        aria-label="Remove item"
                        className="text-xs text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="space-y-1 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-muted)]">Subtotal</span>
                <span className="font-bold text-[var(--color-ink-strong)]">
                  {formatINR(summary.subtotalPaise)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--color-muted)]">Shipping</span>
                <span className="font-semibold text-[var(--color-ink-strong)]">
                  {summary.shippingPaise === 0 ? 'FREE' : formatINR(summary.shippingPaise)}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-[var(--color-muted)]">
              Apply promo codes like <span className="font-mono font-semibold text-[var(--color-ink-strong)]">VECTR10</span> on the checkout page.
            </p>
            <a href="/cart" onClick={() => setOpen(false)} className="btn-primary w-full">
              Checkout &amp; Apply Promo
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
