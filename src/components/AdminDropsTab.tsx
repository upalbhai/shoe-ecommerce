import { useEffect, useState, type SyntheticEvent } from 'react';
import { Calendar, Plus, Trash2, X } from 'lucide-react';
import { DataTable, type ColumnDef } from './ui/DataTable';

interface AdminDrop {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  product_slug: string;
  launch_at: string;
  status: string;
  vip_early_access: boolean;
}

interface AdminDropsTabProps {
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

export default function AdminDropsTab({ onNotify }: AdminDropsTabProps) {
  const [drops, setDrops] = useState<AdminDrop[]>([]);
  const [subsCount, setSubsCount] = useState(0);
  const [alertsCount, setAlertsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [productSlug, setProductSlug] = useState('kix-trainer');
  const [launchAt, setLaunchAt] = useState('');
  const [vip, setVip] = useState(false);

  async function loadDrops() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/drops');
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) setDrops(json.items);
      setSubsCount(Number(json.subscribersCount || 0));
      setAlertsCount(Number(json.alertsCount || 0));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDrops();
  }, []);

  async function handleCreate(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/drops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim() || undefined,
          subtitle: subtitle.trim() || null,
          product_slug: productSlug.trim() || 'kix-trainer',
          launch_at: launchAt,
          vip_early_access: vip,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed');
      setDrawerOpen(false);
      setTitle('');
      setSlug('');
      setSubtitle('');
      onNotify('Scheduled drop created');
      await loadDrops();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create drop', 'err');
    }
  }

  async function handleDelete(id: string) {
    setDrops((list) => list.filter((d) => d.id !== id));
    await fetch('/api/admin/drops', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    onNotify('Drop removed');
  }

  const columns: ColumnDef<AdminDrop>[] = [
    {
      id: 'title',
      header: 'Drop',
      render: (d) => (
        <div>
          <p className="font-display text-base font-bold text-[var(--color-ink-strong)]">{d.title}</p>
          <p className="font-mono text-[11px] text-[var(--color-muted)]">/{d.product_slug}</p>
        </div>
      ),
    },
    {
      id: 'launch',
      header: 'Launch Date',
      render: (d) => new Date(d.launch_at).toLocaleString('en-IN'),
    },
    {
      id: 'vip',
      header: 'Access',
      render: (d) =>
        d.vip_early_access ? (
          <span className="rounded bg-[var(--color-ink-strong)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
            VIP
          </span>
        ) : (
          <span className="text-[var(--color-muted)]">Public</span>
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (d) => (
        <button
          type="button"
          onClick={() => void handleDelete(d.id)}
          aria-label={`Delete ${d.title}`}
          className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Newsletter Subscribers
          </p>
          <p className="font-display mt-1 text-2xl font-black text-[var(--color-ink-strong)]">
            {subsCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Pending Back-in-Stock Alerts
          </p>
          <p className="font-display mt-1 text-2xl font-black text-[var(--color-primary)]">
            {alertsCount}
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={drops}
        keyExtractor={(d) => d.id}
        isLoading={loading}
        emptyMessage="No drops scheduled."
        headerActions={
          <button type="button" onClick={() => setDrawerOpen(true)} className="btn-primary px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Schedule Drop
          </button>
        }
      />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                <Calendar className="mr-2 inline h-5 w-5" />
                Schedule Sneaker Drop
              </h3>
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-full p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Drop Title (e.g. VECTR VOLT 01)"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="Slug (optional)"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <input
                required
                value={productSlug}
                onChange={(e) => setProductSlug(e.target.value)}
                placeholder="Product Slug (e.g. kix-trainer)"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
              />
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Short hype subtitle"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <input
                type="datetime-local"
                required
                value={launchAt}
                onChange={(e) => setLaunchAt(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input type="checkbox" checked={vip} onChange={(e) => setVip(e.target.checked)} />
                VIP Early Access
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDrawerOpen(false)} className="btn-outline px-4 py-2">
                  Cancel
                </button>
                <button type="submit" className="btn-primary px-5 py-2">
                  Create Drop
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
