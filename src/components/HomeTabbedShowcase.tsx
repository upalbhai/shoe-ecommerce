import { useMemo, useState, type CSSProperties } from 'react';
import type { Product } from '../data/mock';
import { formatINR } from '../lib/catalog';
import WishlistButton from './WishlistButton';

type ShowcaseTab = 'all' | 'new' | 'sale' | 'trending';

interface HomeTabbedShowcaseProps {
  products: Product[];
}

export default function HomeTabbedShowcase({ products }: HomeTabbedShowcaseProps) {
  const [tab, setTab] = useState<ShowcaseTab>('all');

  const counts = useMemo(() => {
    const news = products.filter((p) => p.badge === 'New');
    const sales = products.filter((p) => p.badge === 'Sale' || (p.discountPercent ?? 0) > 0);
    const trending = products.filter((p) => p.badge === 'Trending' || p.featured);
    return {
      all: products.length,
      new: news.length,
      sale: sales.length,
      trending: trending.length,
    };
  }, [products]);

  const visibleProducts = useMemo(() => {
    const filtered =
      tab === 'new'
        ? products.filter((p) => p.badge === 'New')
        : tab === 'sale'
          ? products.filter((p) => p.badge === 'Sale' || (p.discountPercent ?? 0) > 0)
          : tab === 'trending'
            ? products.filter((p) => p.badge === 'Trending' || p.featured)
            : products;

    return (filtered.length > 0 ? filtered : products).slice(0, 8);
  }, [products, tab]);

  const tabs: { id: ShowcaseTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Drops', count: counts.all },
    { id: 'trending', label: 'Trending', count: counts.trending },
    { id: 'sale', label: 'On Sale', count: counts.sale },
    { id: 'new', label: 'New Arrivals', count: counts.new },
  ];

  return (
    <section className="mt-20">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Curated Lineup
          </p>
          <h2 className="font-display mt-1 text-3xl font-black text-[var(--color-ink-strong)]">
            Featured Drops
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tabs
            .filter((t) => t.id === 'all' || t.count > 0)
            .map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--color-ink-strong)] text-white shadow-xs'
                      : 'border border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          <a
            href="/explore"
            className="link-underline ml-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-strong)]"
          >
            View All →
          </a>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {visibleProducts.map((product, idx) => {
          const discount = product.discountPercent ?? 0;
          return (
            <div
              key={`${tab}-${product.id}`}
              className="vectr-card vectr-reveal group flex flex-col rounded-2xl border border-[var(--color-border)] bg-white p-3"
              style={{ '--delay': `${idx * 45}ms` } as CSSProperties}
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
                <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md border border-black/5 bg-white/95 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[var(--color-ink-strong)] shadow-xs backdrop-blur-xs">
                    3D STUDIO
                  </span>
                  {product.badge && (
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs ${
                        product.badge === 'Sale'
                          ? 'bg-[var(--color-primary)] text-white'
                          : product.badge === 'Exclusive'
                            ? 'bg-[var(--color-ink-strong)] text-white'
                            : 'bg-neutral-900/85 text-white'
                      }`}
                    >
                      {product.badge}
                    </span>
                  )}
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {!product.inStock && (
                    <span className="rounded-md bg-[var(--color-ink-strong)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      Sold Out
                    </span>
                  )}
                  <WishlistButton productSlug={product.slug} productName={product.name} />
                </div>

                <div className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-2 items-center justify-between rounded-lg bg-white/95 px-3 py-2 opacity-0 shadow-md backdrop-blur-xs transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                    Customize in 3D
                  </span>
                  <span className="text-xs font-bold text-[var(--color-primary)]">→</span>
                </div>
              </div>

              <a
                href={`/products/${product.slug}`}
                className="mt-3.5 flex flex-1 flex-col justify-between space-y-2 px-1 pb-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-black leading-tight text-[var(--color-ink-strong)] transition-colors duration-200 group-hover:text-[var(--color-primary)]">
                      {product.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">{product.category}</p>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-sm font-bold text-[var(--color-ink-strong)]">
                      {formatINR(product.pricePaise)}
                    </span>
                    {product.compareAtPricePaise && product.compareAtPricePaise > product.pricePaise && (
                      <span className="text-[11px] text-[var(--color-muted)] line-through">
                        {formatINR(product.compareAtPricePaise)}
                      </span>
                    )}
                  </div>
                </div>
                {discount > 0 && (
                  <div className="pt-0.5">
                    <span className="inline-block rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                      {discount}% OFF
                    </span>
                  </div>
                )}
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
