import { readApiError } from '../lib/apiError';
import { useState, type SyntheticEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatINR } from '../lib/catalog';
import type { CouponDiscountType, CouponRecord } from '../lib/pricing';
import AsyncSelect, { type LoadOptionsResult } from './ui/AsyncSelect';
import { DataTable, type ColumnDef } from './ui/DataTable';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

interface AdminCouponsTabProps {
  initialCoupons: CouponRecord[];
  initialTotal: number;
  loadCategoriesOptions: (params: {
    page: number;
    limit: number;
    search?: string;
  }) => Promise<LoadOptionsResult>;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onTotalChange: (nextTotal: number) => void;
}

const DISCOUNT_TYPE_CHOICES: StatusOption<CouponDiscountType>[] = [
  {
    value: 'percentage',
    label: 'Percentage (%)',
    badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200',
    dotClass: 'bg-[var(--color-primary)]',
  },
  {
    value: 'fixed',
    label: 'Fixed Amount (₹)',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-600',
  },
  {
    value: 'free_shipping',
    label: 'Free Shipping',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
  },
];

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export default function AdminCouponsTab({
  initialCoupons,
  initialTotal,
  loadCategoriesOptions,
  onNotify,
  onTotalChange,
}: AdminCouponsTabProps) {
  const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('percentage');
  const [discountValueInput, setDiscountValueInput] = useState('10');
  const [minOrderInr, setMinOrderInr] = useState('0');
  const [maxDiscountInr, setMaxDiscountInr] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [usageLimit, setUsageLimit] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('1');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [active, setActive] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<CouponRecord | null>(null);

  async function fetchPage(nextPage: number, nextLimit = limit, nextQ = search) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        q: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/coupons?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setCoupons(json.items);
        const nextTotal = json.total ?? json.items.length;
        setTotal(nextTotal);
        onTotalChange(nextTotal);
        setPage(json.page ?? nextPage);
      }
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingId(null);
    setCode('');
    setDescription('');
    setDiscountType('percentage');
    setDiscountValueInput('10');
    setMinOrderInr('0');
    setMaxDiscountInr('');
    setCategorySlug('');
    setFirstOrderOnly(false);
    setUsageLimit('');
    setPerUserLimit('1');
    setStartsAt('');
    setEndsAt('');
    setActive(true);
    setDrawerOpen(true);
  }

  function openEdit(c: CouponRecord) {
    setEditingId(c.id);
    setCode(c.code);
    setDescription(c.description ?? '');
    setDiscountType(c.discount_type);
    setDiscountValueInput(
      c.discount_type === 'fixed'
        ? String(Math.round(c.discount_value / 100))
        : String(c.discount_value),
    );
    setMinOrderInr(String(Math.round(c.min_order_paise / 100)));
    setMaxDiscountInr(c.max_discount_paise ? String(Math.round(c.max_discount_paise / 100)) : '');
    setCategorySlug(c.category_slug ?? '');
    setFirstOrderOnly(c.first_order_only);
    setUsageLimit(c.usage_limit ? String(c.usage_limit) : '');
    setPerUserLimit(String(c.per_user_limit || 1));
    setStartsAt(toDateInputValue(c.starts_at));
    setEndsAt(toDateInputValue(c.ends_at));
    setActive(c.active);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) {
      onNotify('Enter a valid promo code', 'err');
      return;
    }

    const numericValue =
      discountType === 'free_shipping'
        ? 0
        : discountType === 'fixed'
          ? Math.round((Number(discountValueInput) || 0) * 100)
          : Math.round(Number(discountValueInput) || 0);

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      code: cleanCode,
      description: description.trim() || null,
      discount_type: discountType,
      discount_value: numericValue,
      min_order_paise: Math.max(0, Math.round((Number(minOrderInr) || 0) * 100)),
      max_discount_paise:
        maxDiscountInr && Number(maxDiscountInr) > 0
          ? Math.round(Number(maxDiscountInr) * 100)
          : null,
      category_slug: categorySlug.trim() || null,
      first_order_only: firstOrderOnly,
      usage_limit: usageLimit && Number(usageLimit) > 0 ? Math.floor(Number(usageLimit)) : null,
      per_user_limit: Math.max(1, Math.floor(Number(perUserLimit) || 1)),
      starts_at: startsAt || null,
      ends_at: endsAt ? `${endsAt}T23:59:59.000Z` : null,
      active,
    };

    try {
      const res = await fetch('/api/admin/coupons', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save coupon');

      setDrawerOpen(false);
      onNotify(editingId ? `Updated ${cleanCode}` : `Created ${cleanCode}`);
      await fetchPage(editingId ? page : 1, limit, search);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Coupon save failed', 'err');
    }
  }

  async function toggleActive(c: CouponRecord) {
    const prev = coupons;
    setCoupons((list) => list.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)));
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, active: !c.active }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Update failed'));
      onNotify(`${c.code} ${!c.active ? 'activated' : 'paused'}`);
    } catch {
      setCoupons(prev);
      onNotify('Failed to update coupon state', 'err');
    }
  }

  async function handleDelete(c: CouponRecord) {
    const prev = coupons;
    setCoupons((list) => list.filter((x) => x.id !== c.id));
    setTotal((t) => Math.max(0, t - 1));
    onTotalChange(Math.max(0, total - 1));
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Delete failed'));
      onNotify(`Deleted ${c.code}`);
    } catch {
      setCoupons(prev);
      setTotal(prev.length);
      onTotalChange(prev.length);
      onNotify('Failed to delete coupon', 'err');
    }
  }

  const columns: ColumnDef<CouponRecord>[] = [
    {
      id: 'code',
      header: 'Promo Code',
      render: (c) => (
        <div>
          <span className="inline-block rounded bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--color-ink-strong)]">
            {c.code}
          </span>
          {c.description && <p className="mt-1 text-[11px] text-[var(--color-muted)]">{c.description}</p>}
        </div>
      ),
    },
    {
      id: 'offer',
      header: 'Offer',
      render: (c) => {
        if (c.discount_type === 'free_shipping') {
          return <span className="font-semibold text-emerald-700">Free Shipping</span>;
        }
        if (c.discount_type === 'fixed') {
          return <span className="font-bold">{formatINR(c.discount_value)} OFF</span>;
        }
        return (
          <div>
            <span className="font-bold">{c.discount_value}% OFF</span>
            {c.max_discount_paise && (
              <p className="text-[11px] text-[var(--color-muted)]">
                Max {formatINR(c.max_discount_paise)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: 'min',
      header: 'Min Bag',
      render: (c) =>
        c.min_order_paise > 0 ? formatINR(c.min_order_paise) : <span className="text-[var(--color-muted)]">None</span>,
    },
    {
      id: 'usage',
      header: 'Redemptions',
      render: (c) => (
        <span className="font-mono">
          {c.used_count} / {c.usage_limit ?? '∞'}
        </span>
      ),
    },
    {
      id: 'scope',
      header: 'Rules',
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.category_slug && (
            <span className="rounded bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold">
              {c.category_slug}
            </span>
          )}
          {c.first_order_only && (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
              1st Order
            </span>
          )}
          {c.ends_at && (
            <span className="rounded bg-neutral-100 px-2 py-0.5 text-[10px] text-[var(--color-muted)]">
              Exp {toDateInputValue(c.ends_at)}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'active',
      header: 'Status',
      render: (c) => (
        <button
          type="button"
          onClick={() => void toggleActive(c)}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
            c.active ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'
          }`}
        >
          {c.active ? 'Active' : 'Paused'}
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(c)}
            aria-label={`Edit ${c.code}`}
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(c)}
            aria-label={`Delete ${c.code}`}
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={coupons}
        keyExtractor={(c) => c.id}
        isLoading={loading}
        emptyMessage="No promo codes configured yet."
        page={page}
        limit={limit}
        totalItems={total}
        searchQuery={search}
        placeholderText="Search coupon code..."
        onSearchChange={(val) => {
          setSearch(val);
          void fetchPage(1, limit, val);
        }}
        onPageChange={(nextPage) => void fetchPage(nextPage, limit, search)}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          void fetchPage(1, nextLimit, search);
        }}
        headerActions={
          <button type="button" onClick={openCreate} className="btn-primary px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Create Coupon
          </button>
        }
      />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="fixed inset-0" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {editingId ? `Edit ${code}` : 'Create Promo Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close coupon drawer"
                className="rounded-full p-1 hover:bg-[var(--color-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Promo Code</label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="VECTR20"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Description (shown on checkout)</label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="20% off custom orders above ₹4,000"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Discount Type</label>
                  <StatusSelect
                    value={discountType}
                    options={DISCOUNT_TYPE_CHOICES}
                    ariaLabel="Discount type"
                    onChange={setDiscountType}
                  />
                </div>
                {discountType !== 'free_shipping' && (
                  <div>
                    <label className="mb-1 block font-semibold">
                      {discountType === 'percentage' ? 'Discount (%)' : 'Discount Amount (₹)'}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={discountType === 'percentage' ? 90 : undefined}
                      value={discountValueInput}
                      onChange={(e) => setDiscountValueInput(e.target.value)}
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block font-semibold">Min Order Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={minOrderInr}
                    onChange={(e) => setMinOrderInr(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Max Discount Cap (₹ optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscountInr}
                    onChange={(e) => setMaxDiscountInr(e.target.value)}
                    placeholder="No cap"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Category Scope (Optional)</label>
                  <AsyncSelect
                    clearable
                    placeholder="All Categories"
                    pageSize={15}
                    value={
                      categorySlug
                        ? { _id: categorySlug, id: categorySlug, name: categorySlug }
                        : null
                    }
                    loadOptions={loadCategoriesOptions}
                    onChange={(opt) => {
                      if (!opt || Array.isArray(opt)) setCategorySlug('');
                      else setCategorySlug(String(opt.name ?? opt.label ?? ''));
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Global Usage Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    placeholder="Unlimited"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Per-Customer Limit</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={perUserLimit}
                    onChange={(e) => setPerUserLimit(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Starts Date</label>
                  <input
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Expiry Date</label>
                  <input
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={firstOrderOnly}
                    onChange={(e) => setFirstOrderOnly(e.target.checked)}
                  />
                  First order only
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                  />
                  Active immediately
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="btn-outline px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary px-6 py-2 text-xs">
                  {editingId ? 'Save Coupon' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
              Delete coupon?
            </h3>
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Delete promo code{' '}
              <span className="font-mono font-semibold text-[var(--color-ink-strong)]">
                {confirmDelete.code}
              </span>
              ? Existing paid orders remain unaffected.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="btn-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  void handleDelete(target);
                }}
                className="btn-primary px-4 py-2 text-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
