import { useEffect, useState } from 'react';
import type { Product } from '../data/mock';
import { formatINR } from '../lib/catalog';

const RECENT_KEY = 'vectr_recent_v1';

interface RecentlyViewedClientProps {
  currentSlug: string;
}

export default function RecentlyViewedClient({ currentSlug }: RecentlyViewedClientProps) {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed: string[] = raw ? JSON.parse(raw) : [];
      const clean = Array.isArray(parsed)
        ? parsed.filter((s) => typeof s === 'string' && s.trim().length > 0)
        : [];
      const next = [currentSlug, ...clean.filter((s) => s !== currentSlug)].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));

      const others = next.filter((s) => s !== currentSlug).slice(0, 4);
      if (others.length === 0) return;

      fetch(`/api/products?slugs=${encodeURIComponent(others.join(','))}`)
        .then((r) => r.json())
        .then((json) => {
          if (Array.isArray(json.items)) setItems(json.items);
        })
        .catch(() => {});
    } catch {
      // Ignore storage errors
    }
  }, [currentSlug]);

  if (items.length === 0) return null;

  return (
    <section className="mt-16 border-t border-[var(--color-border)] pt-12">
      <div className="mb-6 flex items-baseline justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Jump Back In
          </p>
          <h2 className="font-display mt-1 text-3xl font-black text-[var(--color-ink-strong)]">
            Recently Viewed
          </h2>
        </div>
        <a href="/explore" className="link-underline text-xs font-semibold text-[var(--color-ink-strong)]">
          Explore All
        </a>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p) => (
          <a key={p.slug} href={`/products/${p.slug}`} className="group block">
            <div className="aspect-square overflow-hidden rounded-xl bg-[var(--color-surface)]">
              <img
                src={p.fallbackImage || '/images/kix-trainer.jpg'}
                alt={p.name}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-black text-[var(--color-ink-strong)] group-hover:text-[var(--color-primary)]">
                {p.name}
              </h3>
              <span className="text-xs font-bold text-[var(--color-ink-strong)]">
                {formatINR(p.pricePaise)}
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
