import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, RotateCcw, Search, Shield, X } from 'lucide-react';

export interface CommandNavItem {
  id: string;
  label: string;
  href: string;
  group: string;
  badge?: number;
}

interface AdminCommandPaletteProps {
  navItems: CommandNavItem[];
  pendingReturns?: number;
}

interface SearchOrderHit {
  id: string;
  razorpay_order_id: string;
  customer_email: string | null;
  status: string;
  return_status?: string | null;
}

interface SearchProductHit {
  id: string;
  name: string;
  sku?: string | null;
  category: string;
}

export default function AdminCommandPalette({
  navItems,
  pendingReturns = 0,
}: AdminCommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [orders, setOrders] = useState<SearchOrderHit[]>([]);
  const [products, setProducts] = useState<SearchProductHit[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
      setActiveIdx(0);
    } else {
      setQuery('');
      setOrders([]);
      setProducts([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setOrders([]);
      setProducts([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [ordRes, prodRes] = await Promise.all([
          fetch(`/api/admin/orders?limit=4&q=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : null)),
          fetch(`/api/admin/products?limit=4&q=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : null)),
        ]);
        setOrders(Array.isArray(ordRes?.items) ? ordRes.items : []);
        setProducts(Array.isArray(prodRes?.items) ? prodRes.items : []);
      } catch {
        // Ignore network/permission issues
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  const quickActions = useMemo(() => {
    const list: { label: string; sub: string; href: string }[] = [];
    if (pendingReturns > 0) {
      list.push({
        label: `Review ${pendingReturns} Return Request(s)`,
        sub: 'Orders · Filter Return Requested',
        href: '/admin/orders?returnStatus=requested',
      });
    }
    if (navItems.some((i) => i.id === 'rbac')) {
      list.push({
        label: 'Manage Staff Roles & Permissions (RBAC)',
        sub: 'System & Access · RBAC Matrix',
        href: '/admin/rbac',
      });
    }
    list.push({
      label: 'Open Live Storefront',
      sub: 'External · Customer Store',
      href: '/',
    });
    return list;
  }, [navItems, pendingReturns]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const routes = navItems
      .filter((i) => !q || i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
      .map((i) => ({
        key: `route-${i.id}`,
        title: i.label,
        subtitle: i.group,
        href: i.href,
        badge: i.badge ? `${i.badge}` : undefined,
      }));

    const actions = quickActions
      .filter((a) => !q || a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q))
      .map((a, idx) => ({
        key: `act-${idx}`,
        title: a.label,
        subtitle: a.sub,
        href: a.href,
        badge: undefined,
      }));

    const orderHits = orders.map((o) => ({
      key: `ord-${o.id}`,
      title: `Order ${o.razorpay_order_id}`,
      subtitle: `${o.customer_email || 'Guest'} · ${o.status}${o.return_status ? ` · Return: ${o.return_status}` : ''}`,
      href: `/admin/orders${o.return_status === 'requested' ? '?returnStatus=requested' : ''}`,
      badge: o.return_status === 'requested' ? 'Return' : undefined,
    }));

    const productHits = products.map((p) => ({
      key: `prod-${p.id}`,
      title: p.name,
      subtitle: `${p.category}${p.sku ? ` · ${p.sku}` : ''}`,
      href: '/admin/products',
      badge: undefined,
    }));

    return [...actions, ...routes, ...orderHits, ...productHits];
  }, [query, navItems, quickActions, orders, products]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (filteredEntries.length ? (i + 1) % filteredEntries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) =>
        filteredEntries.length ? (i - 1 + filteredEntries.length) % filteredEntries.length : 0,
      );
    } else if (e.key === 'Enter' && filteredEntries[activeIdx]) {
      e.preventDefault();
      window.location.href = filteredEntries[activeIdx].href;
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-muted)] transition hover:border-[var(--color-ink-strong)] hover:bg-white"
      >
        <Search className="h-3.5 w-3.5 text-[var(--color-muted)] group-hover:text-[var(--color-ink-strong)]" />
        <span className="hidden sm:inline">Search admin, orders, routes…</span>
        <span className="sm:hidden">Search</span>
        <kbd className="hidden items-center gap-0.5 rounded border border-[var(--color-border)] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--color-ink-strong)] md:inline-flex">
          <Command className="h-2.5 w-2.5" />K
        </kbd>
      </button>

      {open && (
        <div
          className="vectr-fade-in fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Admin Command Search"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
            className="vectr-scale-in w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--color-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                placeholder="Type a page, order ID, customer email, or product..."
                className="flex-1 text-sm text-[var(--color-ink-strong)] placeholder:text-[var(--color-muted)] outline-none"
              />
              {searching && (
                <span className="text-[11px] text-[var(--color-muted)]">Searching…</span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-2">
              {filteredEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--color-muted)]">
                  No matching routes, orders, or products.
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {filteredEntries.map((item, idx) => {
                    const selected = idx === activeIdx;
                    return (
                      <li key={item.key}>
                        <a
                          href={item.href}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => setOpen(false)}
                          className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs transition ${
                            selected
                              ? 'bg-[var(--color-ink-strong)] text-white'
                              : 'text-[var(--color-ink-strong)] hover:bg-[var(--color-surface)]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {item.key.startsWith('act-') ? (
                              <RotateCcw className="h-3.5 w-3.5 shrink-0 opacity-75" />
                            ) : (
                              <Shield className="h-3.5 w-3.5 shrink-0 opacity-75" />
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{item.title}</p>
                              <p
                                className={`truncate text-[10px] ${
                                  selected ? 'text-neutral-300' : 'text-[var(--color-muted)]'
                                }`}
                              >
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span className="rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                                {item.badge}
                              </span>
                            )}
                            <ArrowRight className="h-3.5 w-3.5 opacity-60" />
                          </div>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-[10px] text-[var(--color-muted)]">
              <span>Navigate with ↑ ↓ · Open with ↵</span>
              <span>ESC to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
