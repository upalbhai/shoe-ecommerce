import { useEffect, useState } from 'react';
import { ArrowRight, Heart, ShoppingBag, Sparkles, Trash2 } from 'lucide-react';
import type { Product } from '../data/mock';
import { addToCart } from '../lib/cart';
import { formatINR } from '../lib/catalog';
import { encodeDesignCode } from '../lib/designCode';
import {
  readLocalWishlist,
  syncWishlistWithServer,
  toggleWishlistSlug,
  useWishlist,
} from '../lib/wishlist';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

interface WishlistPageClientProps {
  userEmail?: string | null;
  initialProducts?: Product[];
}

export default function WishlistPageClient({
  userEmail,
  initialProducts = [],
}: WishlistPageClientProps) {
  const { slugs, hydrated } = useWishlist();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(initialProducts.length === 0);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    async function load() {
      let currentSlugs = readLocalWishlist();
      if (userEmail) {
        currentSlugs = await syncWishlistWithServer();
      }

      if (currentSlugs.length === 0) {
        if (active) {
          setProducts([]);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await fetch(
          `/api/products?slugs=${encodeURIComponent(currentSlugs.join(','))}`,
        );
        const json = await res.json();
        if (active && Array.isArray(json.items)) {
          setProducts(json.items);
        }
      } catch {
        // Keep initialProducts if offline
      } finally {
        if (active) setLoading(false);
      }
    }

    if (hydrated) {
      void load();
    }

    return () => {
      active = false;
    };
  }, [hydrated, userEmail]);

  const visibleProducts = products.filter((p) => slugs.includes(p.slug));

  function getChosenSize(product: Product): string {
    const existing = selectedSizes[product.slug];
    if (existing) return existing;
    const inStockSize = product.sizes.find((s) => (product.sizeStock?.[s] ?? 0) > 0);
    return inStockSize ?? product.sizes[0] ?? 'UK 8';
  }

  function handleMoveToBag(product: Product) {
    const size = getChosenSize(product);
    const defaultPreset = product.presets[0] ?? { name: 'Original', hex: '#FFFFFF' };
    const designCode = encodeDesignCode(product.shortCode, defaultPreset.hex);
    addToCart({
      productSlug: product.slug,
      productName: product.name,
      pricePaise: product.pricePaise,
      compareAtPricePaise: product.compareAtPricePaise ?? null,
      category: product.category,
      size,
      colorName: defaultPreset.name,
      colorHex: defaultPreset.hex,
      designCode,
    });
  }

  if (!hydrated || loading) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-muted)]">
        Loading your saved sneakers...
      </div>
    );
  }

  if (visibleProducts.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-16 text-center">
        <Heart className="mx-auto h-10 w-10 text-[var(--color-subtle)]" />
        <h2 className="font-display mt-4 text-3xl font-black text-[var(--color-ink-strong)]">
          Your wishlist is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-muted)]">
          Tap the heart icon on any sneaker card or in the 3D Studio to save pairs for later.
          {!userEmail && ' Sign in anytime to sync saved drops across devices.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="/explore" className="btn-primary text-xs">
            Explore Sneakers
          </a>
          {!userEmail && (
            <a href="/signin?next=/wishlist" className="btn-outline text-xs">
              Sign In to Sync
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!userEmail && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-xs">
          <span className="text-[var(--color-ink)]">
            Saved on this browser ({visibleProducts.length} pair{visibleProducts.length > 1 ? 's' : ''}). Sign in to back up and sync across devices.
          </span>
          <a href="/signin?next=/wishlist" className="font-semibold text-[var(--color-primary)] hover:underline">
            Sign in & Sync →
          </a>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visibleProducts.map((product) => {
          const chosenSize = getChosenSize(product);
          const sizeOptions: StatusOption<string>[] = product.sizes.map((s) => {
            const qty = product.sizeStock?.[s] ?? 0;
            return {
              value: s,
              label: qty > 0 ? `${s} (${qty})` : `${s} (Out)`,
              badgeClass:
                qty > 0
                  ? 'border-[var(--color-border)] bg-white text-[var(--color-ink-strong)]'
                  : 'border-neutral-200 bg-neutral-100 text-neutral-400',
              dotClass: qty > 0 ? 'bg-emerald-500' : 'bg-neutral-400',
            };
          });
          const discount = product.discountPercent ?? 0;

          return (
            <div
              key={product.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-white"
            >
              <div className="group relative aspect-square overflow-hidden bg-[var(--color-surface)]">
                <a href={`/products/${product.slug}`} className="block h-full w-full">
                  <img
                    src={product.fallbackImage || '/images/kix-trainer.jpg'}
                    alt={product.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </a>
                {product.badge && (
                  <span
                    className={`pointer-events-none absolute top-3 left-3 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${product.badge === 'Sale'
                        ? 'bg-[var(--color-primary)] text-white'
                        : product.badge === 'Exclusive'
                          ? 'bg-[var(--color-ink-strong)] text-white'
                          : 'bg-white/95 text-[var(--color-ink-strong)]'
                      }`}
                  >
                    {product.badge}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void toggleWishlistSlug(product.slug)}
                  aria-label={`Remove ${product.name} from wishlist`}
                  className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border)] bg-white/95 text-[var(--color-muted)] shadow-sm hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    {product.category}
                  </p>
                  <a
                    href={`/products/${product.slug}`}
                    className="font-display mt-0.5 block text-xl font-black text-[var(--color-ink-strong)] hover:text-[var(--color-primary)]"
                  >
                    {product.name}
                  </a>

                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <span className="text-base font-black text-[var(--color-ink-strong)]">
                      {formatINR(product.pricePaise)}
                    </span>
                    {product.compareAtPricePaise && product.compareAtPricePaise > product.pricePaise && (
                      <>
                        <span className="text-xs text-[var(--color-muted)] line-through">
                          {formatINR(product.compareAtPricePaise)}
                        </span>
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                          {discount}% OFF
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-[var(--color-border)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--color-muted)]">
                      Size
                    </span>
                    <StatusSelect
                      value={chosenSize}
                      options={sizeOptions}
                      ariaLabel={`Select size for ${product.name}`}
                      onChange={(val) =>
                        setSelectedSizes((prev) => ({ ...prev, [product.slug]: val }))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!product.inStock || (product.sizeStock?.[chosenSize] ?? 1) === 0}
                      onClick={() => handleMoveToBag(product)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Move to Bag
                    </button>
                    <a
                      href={`/products/${product.slug}`}
                      className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
                    >
                      3D Studio
                      <ArrowRight className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
