import { useEffect, useState } from 'react';
import {
  Heart,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Search,
  ShoppingBag,
  Tag,
  User,
  X,
} from 'lucide-react';
import type { Category, Product } from '../data/mock';
import { formatINR } from '../lib/catalog';
import { useCart, openCartDrawer } from '../lib/cart';
import { syncWishlistWithServer, useWishlist } from '../lib/wishlist';
import CartDrawer from './CartDrawer';
import AsyncSelect from './ui/AsyncSelect';

interface NavbarProps {
  userEmail?: string | null;
  isAdmin?: boolean;
  categories?: Category[];
  announcements?: string[];
}

const DEFAULT_ANNOUNCEMENTS = [
  "FREE PAN-INDIA DISPATCH ABOVE ₹4,999 · USE CODE VECTR10",
  "360° REAL-TIME 3D LAB · LOCK YOUR CUSTOM COLORWAY",
  "14-DAY EASY SIZE EXCHANGES · INSTANT RAZORPAY CHECKOUT",
];

export default function Navbar({
  userEmail,
  isAdmin = false,
  categories = [],
  announcements = DEFAULT_ANNOUNCEMENTS,
}: NavbarProps) {
  const tickerItems = announcements.length > 0 ? announcements : DEFAULT_ANNOUNCEMENTS;
  const [annIdx, setAnnIdx] = useState(0);
  const { count } = useCart();
  const { count: wishlistCount } = useWishlist();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const id = setInterval(() => setAnnIdx((i) => (i + 1) % tickerItems.length), 4500);
    return () => clearInterval(id);
  }, [tickerItems.length]);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/products?limit=5&q=${encodeURIComponent(q)}`);
        const json = await res.json();
        if (Array.isArray(json.items)) setSearchResults(json.items);
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [searchQuery, searchOpen]);

  useEffect(() => {
    if (!userEmail) return;
    const win = window as Window & { __vectrWishlistSynced?: string };
    if (win.__vectrWishlistSynced === userEmail) return;
    win.__vectrWishlistSynced = userEmail;
    void syncWishlistWithServer();
  }, [userEmail]);

  return (
    <>
      <div className="bg-[var(--color-ink-strong)] px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-white">
        <span key={annIdx} className="vectr-fade-in inline-block">
          {tickerItems[annIdx % tickerItems.length]}
        </span>
      </div>

      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-white">
        <div className="container-vectr flex h-16 items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-2.5">
            <img src="/images/logo.png" alt="VECTR logo" className="h-8 w-8 object-contain" />
            <span className="font-display text-3xl font-black tracking-tight text-[var(--color-ink-strong)]">
              VECTR<span className="text-[var(--color-primary)]">.</span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-xs font-semibold uppercase tracking-wider text-[var(--color-ink)] lg:flex">
            <a href="/explore" className="transition-colors hover:text-[var(--color-primary)]">
              Explore
            </a>
            <a href="/drops" className="transition-colors hover:text-[var(--color-primary)]">
              Drops
            </a>
            <a href="/products/kix-trainer" className="transition-colors hover:text-[var(--color-primary)]">
              3D Studio
            </a>
            <a
              href="/explore?onSale=true"
              className="inline-flex items-center gap-1 text-[var(--color-primary)] transition-opacity hover:opacity-80"
            >
              <Tag className="h-3.5 w-3.5" />
              Sale
            </a>
            <a href="/blog" className="transition-colors hover:text-[var(--color-primary)]">
              Journal
            </a>
            {isAdmin && (
              <a
                href="/admin"
                className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-[var(--color-primary)] transition-colors hover:bg-red-100"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Admin
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search sneakers"
              className="rounded-full p-2 text-[var(--color-ink)] hover:bg-[var(--color-surface)]"
            >
              <Search className="h-4 w-4" />
            </button>

            <a
              href="/wishlist"
              aria-label={`Wishlist (${wishlistCount})`}
              className="relative inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  wishlistCount > 0 ? 'fill-[var(--color-primary)] text-[var(--color-primary)]' : ''
                }`}
              />
              <span>{wishlistCount}</span>
            </a>

            <a
              href={userEmail ? '/account' : '/signin'}
              className="hidden items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)] sm:inline-flex"
            >
              <User className="h-3.5 w-3.5" />
              {userEmail ? 'Account' : 'Sign In'}
            </a>

            <button
              type="button"
              onClick={openCartDrawer}
              aria-label="Open shopping bag"
              className="relative inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink-strong)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{count}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="inline-flex rounded-md p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface)] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[var(--color-border)] bg-white px-6 py-4 lg:hidden">
            <nav className="flex flex-col gap-3 text-sm font-medium">
              <a href="/explore" onClick={() => setMobileOpen(false)}>
                New Drops
              </a>
              <a
                href="/explore?onSale=true"
                onClick={() => setMobileOpen(false)}
                className="font-semibold text-[var(--color-primary)]"
              >
                Sale &amp; Deals
              </a>
              <a href="/products/kix-trainer" onClick={() => setMobileOpen(false)}>
                3D Studio
              </a>
              <AsyncSelect
                placeholder="Browse Categories..."
                pageSize={15}
                loadOptions={async ({ page, limit, search }) => {
                  const qs = new URLSearchParams({
                    page: String(page),
                    limit: String(limit),
                    search: search ?? '',
                  });
                  const res = await fetch(`/api/categories?${qs.toString()}`);
                  return res.json();
                }}
                onChange={(opt) => {
                  if (opt && !Array.isArray(opt) && opt.name) {
                    setMobileOpen(false);
                    window.location.href = `/explore?category=${encodeURIComponent(String(opt.name))}`;
                  }
                }}
              />
              <a href="/wishlist" onClick={() => setMobileOpen(false)}>
                Wishlist ({wishlistCount})
              </a>
              <a href="/inquire" onClick={() => setMobileOpen(false)}>
                Custom / Bulk Inquiry
              </a>
              <a href="/cart" onClick={() => setMobileOpen(false)}>
                Bag ({count})
              </a>
              <a href={userEmail ? '/account' : '/signin'} onClick={() => setMobileOpen(false)}>
                {userEmail ? 'My Account' : 'Sign In'}
              </a>
              {isAdmin && (
                <a
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="font-semibold text-[var(--color-primary)]"
                >
                  Admin Dashboard
                </a>
              )}
            </nav>
          </div>
        )}
      </header>

      {searchOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[var(--color-border)] bg-white shadow-xl">
          <div className="container-vectr space-y-4 py-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                window.location.href = `/explore?q=${encodeURIComponent(searchQuery.trim())}`;
              }}
              className="flex items-center gap-2"
            >
              <Search className="h-4 w-4 text-[var(--color-muted)]" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search silhouettes, categories, or SKUs..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-full p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            {!searchQuery.trim() ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--color-muted)]">Trending:</span>
                {['Trainer', 'Runner', 'Court', 'Training'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setSearchQuery(term)}
                    className="rounded-full border border-[var(--color-border)] px-3 py-1 hover:border-[var(--color-ink-strong)]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            ) : searching ? (
              <p className="text-xs text-[var(--color-muted)]">Searching...</p>
            ) : searchResults.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">
                No matching sneakers. <a href="/explore" className="underline">Browse all drops</a>
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {searchResults.map((item) => (
                  <a
                    key={item.slug}
                    href={`/products/${item.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] p-2 hover:border-[var(--color-ink-strong)]"
                  >
                    <img
                      src={item.fallbackImage || '/images/kix-trainer.jpg'}
                      alt={item.name}
                      className="h-12 w-12 rounded object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[var(--color-ink-strong)]">
                        {item.name}
                      </p>
                      <p className="text-xs font-semibold text-[var(--color-primary)]">
                        {formatINR(item.pricePaise)}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <CartDrawer />
    </>
  );
}
