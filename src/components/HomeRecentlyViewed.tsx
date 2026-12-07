import { useEffect, useState } from 'react';
import type { Product } from '../data/mock';
import { formatINR } from '../lib/catalog';
import WishlistButton from './WishlistButton';

const RECENT_KEY = 'vectr_recent_v1';

export default function HomeRecentlyViewed() {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed: string[] = raw ? JSON.parse(raw) : [];
      const slugs = Array.isArray(parsed)
        ? parsed.filter((s) => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
        : [];
      if (slugs.length === 0) return;

      fetch(`/api/products?slugs=${encodeURIComponent(slugs.join(','))}`)
        .then((r) => r.json())
        .then((json) => {
          if (Array.isArray(json.items)) setItems(json.items);
        })
        .catch(() => {});
    } catch {
      // Ignore storage errors
    }
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="mt-20 border-t border-[var(--color-border)] pt-14">
      <div className="mb-7 flex items-baseline justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Jump Back In
          </p>
          <h2 className="font-display mt-1 text-3xl font-black text-[var(--color-ink-strong)]">
            Recently Viewed Pairs
          </h2>
        </div>
        <a
          href="/explore"
          className="link-underline text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-strong)]"
        >
          Browse All →
        </a>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((product) => (
          <div
            key={product.slug}
            className="vectr-card group flex flex-col rounded-2xl border border-[var(--color-border)] bg-white p-3"
          >
            <div className="relative aspect-square overflow-hidden rounded-xl bg-[var(--color-surface)]">
              <a href={`/products/${product.slug}`} className="block h-full w-full">
                <img
                  src={product.fallbackImage || '/images/kix-trainer.jpg'}
                  alt={product.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </a>
              <div className="absolute top-3 right-3">
                <WishlistButton productSlug={product.slug} productName={product.name} />
              </div>
            </div>
            <a href={`/products/${product.slug}`} className="mt-3 flex items-baseline justify-between gap-2 px-1 pb-1">
              <div>
                <h3 className="font-display text-lg font-black text-[var(--color-ink-strong)] group-hover:text-[var(--color-primary)]">
                  {product.name}
                </h3>
                <p className="text-xs text-[var(--color-muted)]">{product.category}</p>
              </div>
              <span className="text-sm font-bold text-[var(--color-ink-strong)]">
                {formatINR(product.pricePaise)}
              </span>
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
