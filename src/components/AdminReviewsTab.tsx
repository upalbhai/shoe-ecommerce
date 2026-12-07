import { readApiError } from '../lib/apiError';
import { useState } from 'react';
import { MessageSquare, Star, Trash2 } from 'lucide-react';
import { DataTable, type ColumnDef } from './ui/DataTable';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

export interface AdminReview {
  id: string;
  product_slug: string;
  author_name: string;
  rating: number;
  title: string | null;
  body: string;
  verified_purchase: boolean;
  helpful_count: number;
  status: 'pending' | 'approved' | 'hidden';
  admin_reply: string | null;
  created_at: string;
}

interface AdminReviewsTabProps {
  initialReviews: AdminReview[];
  initialTotal: number;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
  onTotalChange: (n: number) => void;
}

const REVIEW_STATUS_CHOICES: StatusOption<AdminReview['status']>[] = [
  { value: 'approved', label: 'approved', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'pending', label: 'pending', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
  { value: 'hidden', label: 'hidden', badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-200', dotClass: 'bg-neutral-500' },
];

export default function AdminReviewsTab({
  initialReviews,
  initialTotal,
  onNotify,
  onTotalChange,
}: AdminReviewsTabProps) {
  const [reviews, setReviews] = useState<AdminReview[]>(initialReviews);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  async function fetchPage(nextPage: number, nextLimit = limit, nextQ = search) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        q: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/reviews?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setReviews(json.items);
        const nextTotal = json.total ?? json.items.length;
        setTotal(nextTotal);
        onTotalChange(nextTotal);
        setPage(json.page ?? nextPage);
      }
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(id: string, status: AdminReview['status']) {
    const prev = reviews;
    setReviews((list) => list.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      onNotify(`Review marked ${status}`);
    } catch {
      setReviews(prev);
      onNotify('Failed to update review', 'err');
    }
  }

  async function replyToReview(r: AdminReview) {
    const reply = window.prompt('Admin reply (leave empty to clear):', r.admin_reply ?? '');
    if (reply === null) return;
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: r.id, admin_reply: reply }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      setReviews((list) => list.map((x) => (x.id === r.id ? { ...x, admin_reply: reply || null } : x)));
      onNotify('Saved reply');
    } catch {
      onNotify('Could not save reply', 'err');
    }
  }

  async function deleteReview(id: string) {
    const prev = reviews;
    setReviews((list) => list.filter((r) => r.id !== id));
    setTotal((t) => Math.max(0, t - 1));
    onTotalChange(Math.max(0, total - 1));
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      onNotify('Review deleted');
    } catch {
      setReviews(prev);
      setTotal(prev.length);
      onTotalChange(prev.length);
      onNotify('Delete failed', 'err');
    }
  }

  const columns: ColumnDef<AdminReview>[] = [
    {
      id: 'product',
      header: 'Sneaker / Author',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-bold text-[var(--color-ink-strong)]">/{r.product_slug}</p>
          <p className="text-[11px] text-[var(--color-muted)]">
            {r.author_name} {r.verified_purchase ? '· Verified' : ''}
          </p>
        </div>
      ),
    },
    {
      id: 'rating',
      header: 'Rating',
      render: (r) => (
        <span className="inline-flex items-center gap-1 font-bold text-amber-600">
          {r.rating} <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
        </span>
      ),
    },
    {
      id: 'body',
      header: 'Review',
      render: (r) => (
        <div className="max-w-xs">
          {r.title && <p className="font-semibold text-[var(--color-ink-strong)]">{r.title}</p>}
          <p className="line-clamp-2 text-[11px] text-[var(--color-muted)]">{r.body}</p>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (
        <StatusSelect
          value={r.status}
          options={REVIEW_STATUS_CHOICES}
          ariaLabel="Review status"
          onChange={(next) => void updateStatus(r.id, next)}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => void replyToReview(r)}
            aria-label="Reply"
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]"
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void deleteReview(r.id)}
            aria-label="Delete"
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={reviews}
      keyExtractor={(r) => r.id}
      isLoading={loading}
      emptyMessage="No customer reviews submitted yet."
      page={page}
      limit={limit}
      totalItems={total}
      searchQuery={search}
      placeholderText="Search sneaker slug, author, or text..."
      onSearchChange={(val) => {
        setSearch(val);
        void fetchPage(1, limit, val);
      }}
      onPageChange={(nextPage) => void fetchPage(nextPage, limit, search)}
      onLimitChange={(nextLimit) => {
        setLimit(nextLimit);
        void fetchPage(1, nextLimit, search);
      }}
    />
  );
}
