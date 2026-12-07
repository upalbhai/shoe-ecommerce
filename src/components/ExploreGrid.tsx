import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Tag } from 'lucide-react';
import type { Category, Product } from '../data/mock';
import { formatINR, type CatalogSort } from '../lib/catalog';
import WishlistButton from './WishlistButton';
import AsyncSelect, { type AsyncSelectOption } from './ui/AsyncSelect';
import { Skeleton } from './ui/skeleton';

interface ExploreGridProps {
  initialItems: Product[];
  initialPage: number;
  initialTotalPages: number;
  initialTotal: number;
  categories: Category[];
  initialCategory?: string | null;
  initialQuery?: string | null;
  initialOnSale?: boolean;
  initialSort?: string | null;
}

const PAGE_SIZE = 8;

const SORT_OPTIONS: AsyncSelectOption[] = [
  { _id: 'featured', id: 'featured', name: 'Featured', label: 'Featured' },
  { _id: 'newest', id: 'newest', name: 'Newest Drops', label: 'Newest Drops' },
  { _id: 'biggest-discount', id: 'biggest-discount', name: 'Biggest Discount', label: 'Biggest Discount' },
  { _id: 'price-asc', id: 'price-asc', name: 'Price: Low to High', label: 'Price: Low to High' },
  { _id: 'price-desc', id: 'price-desc', name: 'Price: High to Low', label: 'Price: High to Low' },
];

const VALID_SORTS = new Set<CatalogSort>([
  'featured',
  'newest',
  'price-asc',
  'price-desc',
  'biggest-discount',
]);

export default function ExploreGrid({
  initialItems,
  initialPage,
  initialTotalPages,
  initialTotal,
  initialCategory,
  initialQuery,
  initialOnSale = false,
  initialSort,
}: ExploreGridProps) {
  const cleanCategory =
    initialCategory && initialCategory.trim() && initialCategory !== 'All'
      ? initialCategory.trim()
      : 'All';
  const validSort: CatalogSort =
    initialSort && VALID_SORTS.has(initialSort as CatalogSort)
      ? (initialSort as CatalogSort)
      : 'featured';

  const [items, setItems] = useState<Product[]>(initialItems);
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [total, setTotal] = useState(initialTotal);
  const [query, setQuery] = useState(initialQuery ?? '');
  const [category, setCategory] = useState<string>(cleanCategory);
  const [onSale, setOnSale] = useState<boolean>(initialOnSale);
  const [sort, setSort] = useState<CatalogSort>(validSort);
  const [loading, setLoading] = useState(false);

  const firstRender = useRef(true);
  const revRef = useRef(0);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  function syncUrl(
    nextPage: number,
    nextCategory: string,
    nextQuery: string,
    nextOnSale: boolean,
    nextSort: CatalogSort,
  ) {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (nextCategory !== 'All') url.searchParams.set('category', nextCategory);
    else url.searchParams.delete('category');
    if (nextQuery.trim()) url.searchParams.set('q', nextQuery.trim());
    else url.searchParams.delete('q');
    if (nextOnSale) url.searchParams.set('onSale', 'true');
    else url.searchParams.delete('onSale');
    if (nextSort !== 'featured') url.searchParams.set('sort', nextSort);
    else url.searchParams.delete('sort');
    if (nextPage > 1) url.searchParams.set('page', String(nextPage));
    else url.searchParams.delete('page');
    window.history.replaceState(window.history.state, '', url.toString());
  }

  async function fetchPage(
    nextPage: number,
    nextCategory: string,
    nextQuery: string,
    nextOnSale: boolean,
    nextSort: CatalogSort,
    shouldScroll = false,
  ) {
    const rev = ++revRef.current;
    syncUrl(nextPage, nextCategory, nextQuery, nextOnSale, nextSort);
    setLoading(true);

    if (shouldScroll && topAnchorRef.current) {
      topAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const qs = new URLSearchParams({
      page: String(nextPage),
      pageSize: String(PAGE_SIZE),
      category: nextCategory,
      q: nextQuery,
      sort: nextSort,
    });
    if (nextOnSale) qs.set('onSale', 'true');

    try {
      const res = await fetch(`/api/products?${qs.toString()}`);
      const json = await res.json();
      if (rev !== revRef.current) return;
      if (Array.isArray(json.items)) {
        setItems(json.items);
        setPage(json.page ?? nextPage);
        setTotalPages(json.totalPages ?? 1);
        setTotal(json.total ?? json.items.length);
      }
    } catch {
      // Keep current items on transient failure
    } finally {
      if (rev === revRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchPage(1, category, query, onSale, sort, false);
    }, 200);
    return () => clearTimeout(timer);
  }, [query, category, onSale, sort]);

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(totalPages, startPage + 4);
  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(total, page * PAGE_SIZE);

  return (
    <div ref={topAnchorRef} className="scroll-mt-24 space-y-8">
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--color-border)] pb-5 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setOnSale(false);
            }}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
              category === 'All' && !onSale
                ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
            }`}
          >
            All Drops
          </button>

          <button
            type="button"
            onClick={() => setOnSale((v) => !v)}
            aria-pressed={onSale}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              onSale
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            On Sale
          </button>

          <div className="w-56">
            <AsyncSelect
              placeholder="Filter by category..."
              clearable
              pageSize={15}
              value={category !== 'All' ? { _id: category, id: category, name: category } : null}
              loadOptions={async ({ page: p, limit, search }) => {
                const qs = new URLSearchParams({
                  page: String(p),
                  limit: String(limit),
                  search: search ?? '',
                });
                const res = await fetch(`/api/categories?${qs.toString()}`);
                return res.json();
              }}
              onChange={(opt) => {
                if (!opt || Array.isArray(opt)) {
                  setCategory('All');
                } else {
                  setCategory(String(opt.name ?? opt.label ?? 'All'));
                }
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sneakers..."
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-4 pl-9 text-xs text-[var(--color-ink-strong)] outline-none focus:border-[var(--color-ink-strong)] focus:bg-white"
            />
          </div>

          <div className="w-48">
            <AsyncSelect
              searchable={false}
              value={SORT_OPTIONS.find((s) => s.id === sort) ?? SORT_OPTIONS[0]}
              loadOptions={async ({ search }) => {
                const q = (search ?? '').toLowerCase();
                const filtered = SORT_OPTIONS.filter((s) => s.name?.toLowerCase().includes(q));
                return {
                  data: filtered,
                  meta: { pagination: { page: 1, limit: 10, total: filtered.length, totalPages: 1 } },
                };
              }}
              onChange={(opt) => {
                if (opt && !Array.isArray(opt) && opt.id) {
                  setSort(opt.id as CatalogSort);
                }
              }}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/3" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center">
          <p className="font-display text-2xl font-bold text-[var(--color-ink-strong)]">
            No sneakers match that filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setOnSale(false);
              setSort('featured');
            }}
            className="btn-dark mt-4 text-xs"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((product, idx) => {
              const discount = product.discountPercent ?? 0;
              return (
                <div
                  key={product.id}
                  className="vectr-card vectr-reveal group flex flex-col rounded-2xl border border-[var(--color-border)] bg-white p-3"
                  style={{ "--delay": `${(idx % 8) * 40}ms` } as React.CSSProperties}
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
                      {!product.inStock ? (
                        <span className="rounded-md bg-[var(--color-ink-strong)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          Sold Out
                        </span>
                      ) : product.stockQuantity <= 5 ? (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          Low Stock
                        </span>
                      ) : null}
                      <WishlistButton productSlug={product.slug} productName={product.name} />
                    </div>

                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-2 items-center justify-between rounded-lg bg-white/95 px-3 py-2 opacity-0 shadow-md backdrop-blur-xs transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                        Customize in 3D
                      </span>
                      <span className="text-xs font-bold text-[var(--color-primary)]">→</span>
                    </div>
                  </div>

                  <a href={`/products/${product.slug}`} className="mt-3.5 flex flex-1 flex-col justify-between space-y-2 px-1 pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-black leading-tight text-[var(--color-ink-strong)] transition-colors duration-200 group-hover:text-[var(--color-primary)]">
                          {product.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--color-muted)]">{product.category}</p>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-bold text-[var(--color-ink-strong)]">
                          {formatINR(product.pricePaise)}
                        </span>
                        {product.compareAtPricePaise &&
                          product.compareAtPricePaise > product.pricePaise && (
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

          {/* Numbered Pagination with Smooth Scroll to Top */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--color-border)] pt-6 text-xs sm:flex-row">
            <span className="text-[var(--color-muted)]">
              Showing <span className="font-semibold text-[var(--color-ink-strong)]">{startIdx}–{endIdx}</span> of{' '}
              <span className="font-semibold text-[var(--color-ink-strong)]">{total}</span> sneakers
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => fetchPage(page - 1, category, query, onSale, sort, true)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-3 py-1.5 font-semibold text-[var(--color-ink-strong)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>

              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => fetchPage(num, category, query, onSale, sort, true)}
                  className={`h-8 min-w-8 rounded-full px-2.5 text-xs font-semibold transition ${
                    num === page
                      ? 'bg-[var(--color-ink-strong)] text-white'
                      : 'border border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
                  }`}
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => fetchPage(page + 1, category, query, onSale, sort, true)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-3 py-1.5 font-semibold text-[var(--color-ink-strong)] disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
