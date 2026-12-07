import { useEffect, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import AsyncSelect, { type AsyncSelectOption } from './ui/AsyncSelect';
import { DataTable, type ColumnDef } from './ui/DataTable';
import { Skeleton } from './ui/skeleton';

interface AdminBannerRow {
  id: string;
  slug: string;
  placement: 'hero' | 'mid_promo';
  theme: 'dark' | 'crimson' | 'light';
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  promo_code: string | null;
  cta_label: string;
  cta_href: string;
  secondary_cta_label: string | null;
  secondary_cta_href: string | null;
  image_url: string | null;
  sort_order: number;
  active: boolean;
}

const PLACEMENT_OPTIONS: AsyncSelectOption[] = [
  { _id: 'hero', id: 'hero', name: 'Hero Banner Slider', label: 'Hero Banner Slider' },
  { _id: 'mid_promo', id: 'mid_promo', name: 'Mid-Page Promo Strip', label: 'Mid-Page Promo Strip' },
];

const THEME_OPTIONS: AsyncSelectOption[] = [
  { _id: 'dark', id: 'dark', name: 'Obsidian Dark (#111)', label: 'Obsidian Dark (#111)' },
  { _id: 'crimson', id: 'crimson', name: 'Studio Crimson (#8B1D1D)', label: 'Studio Crimson (#8B1D1D)' },
  { _id: 'light', id: 'light', name: 'Gallery Chalk (#F5F5F5)', label: 'Gallery Chalk (#F5F5F5)' },
];

export default function AdminBannersTab() {
  const [banners, setBanners] = useState<AdminBannerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [placement, setPlacement] = useState<'hero' | 'mid_promo'>('hero');
  const [theme, setTheme] = useState<'dark' | 'crimson' | 'light'>('dark');
  const [eyebrow, setEyebrow] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore Drops');
  const [ctaHref, setCtaHref] = useState('/explore');
  const [secondaryLabel, setSecondaryLabel] = useState('');
  const [secondaryHref, setSecondaryHref] = useState('');
  const [imageUrl, setImageUrl] = useState('/images/kix-trainer.jpg');
  const [sortOrder, setSortOrder] = useState('1');
  const [active, setActive] = useState(true);

  function notify(msg: string, err = false) {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 2800);
  }

  async function loadBanners() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/banners');
      if (res.status === 503) {
        setSchemaMissing(true);
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      setSchemaMissing(false);
      if (Array.isArray(json.items)) setBanners(json.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBanners();
  }, []);

  function openCreate() {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setPlacement('hero');
    setTheme('dark');
    setEyebrow('LIMITED STUDIO DROP');
    setSubtitle('');
    setBadgeText('NEW CAMPAIGN');
    setPromoCode('');
    setCtaLabel('Shop Now');
    setCtaHref('/explore');
    setSecondaryLabel('');
    setSecondaryHref('');
    setImageUrl('/images/kix-trainer.jpg');
    setSortOrder(String(banners.filter((b) => b.placement === 'hero').length + 1));
    setActive(true);
    setModalError(null);
    setModalOpen(true);
  }

  function openEdit(b: AdminBannerRow) {
    setEditingId(b.id);
    setTitle(b.title);
    setSlug(b.slug);
    setPlacement(b.placement);
    setTheme(b.theme);
    setEyebrow(b.eyebrow ?? '');
    setSubtitle(b.subtitle ?? '');
    setBadgeText(b.badge_text ?? '');
    setPromoCode(b.promo_code ?? '');
    setCtaLabel(b.cta_label);
    setCtaHref(b.cta_href);
    setSecondaryLabel(b.secondary_cta_label ?? '');
    setSecondaryHref(b.secondary_cta_href ?? '');
    setImageUrl(b.image_url ?? '');
    setSortOrder(String(b.sort_order ?? 1));
    setActive(b.active);
    setModalError(null);
    setModalOpen(true);
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', 'image');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');
      if (json.url) setImageUrl(String(json.url));
      notify('Banner image uploaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setModalError(msg);
      notify(msg, true);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/banners', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim(),
          slug: slug.trim() || undefined,
          placement,
          theme,
          eyebrow: eyebrow.trim() || null,
          subtitle: subtitle.trim() || null,
          badge_text: badgeText.trim() || null,
          promo_code: promoCode.trim().toUpperCase() || null,
          cta_label: ctaLabel.trim() || 'Shop Now',
          cta_href: ctaHref.trim() || '/explore',
          secondary_cta_label: secondaryLabel.trim() || null,
          secondary_cta_href: secondaryHref.trim() || null,
          image_url: imageUrl.trim() || null,
          sort_order: Number(sortOrder) || 1,
          active,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save banner');
      setModalOpen(false);
      notify(editingId ? 'Banner updated' : 'Banner created');
      await loadBanners();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      setModalError(msg);
      notify(msg, true);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(b: AdminBannerRow) {
    setBanners((list) => list.map((x) => (x.id === b.id ? { ...x, active: !x.active } : x)));
    await fetch('/api/admin/banners', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: b.id, active: !b.active }),
    });
    notify(!b.active ? 'Banner activated' : 'Banner hidden');
  }

  async function handleDelete(id: string) {
    setBanners((list) => list.filter((x) => x.id !== id));
    await fetch('/api/admin/banners', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    notify('Banner deleted');
  }

  const columns: ColumnDef<AdminBannerRow>[] = [
    {
      id: 'banner',
      header: 'Campaign Banner',
      render: (b) => (
        <div className="flex items-center gap-3">
          <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
            {b.image_url ? (
              <img src={b.image_url} alt={b.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] font-bold uppercase text-[var(--color-muted)]">
                Text
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-black text-[var(--color-ink-strong)]">
              {b.title}
            </p>
            <p className="truncate text-[11px] text-[var(--color-muted)]">
              {b.eyebrow || b.slug} {b.promo_code ? `· Code: ${b.promo_code}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'placement',
      header: 'Slot & Theme',
      render: (b) => (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded bg-[var(--color-surface)] px-2 py-0.5 font-semibold uppercase text-[var(--color-ink-strong)]">
            {b.placement === 'hero' ? 'Hero Slider' : 'Mid Promo'}
          </span>
          <span className="rounded border border-[var(--color-border)] px-2 py-0.5 capitalize text-[var(--color-muted)]">
            {b.theme} · #{b.sort_order}
          </span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (b) => (
        <button
          type="button"
          onClick={() => toggleActive(b)}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
            b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-[var(--color-muted)]'
          }`}
        >
          {b.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {b.active ? 'Active' : 'Hidden'}
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (b) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(b)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-ink-strong)]"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => handleDelete(b.id)}
            aria-label={`Delete ${b.title}`}
            className="rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-primary)] hover:border-[var(--color-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold ${
            toast.err ? 'bg-red-50 text-[var(--color-primary)]' : 'bg-[var(--color-ink-strong)] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {schemaMissing ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-900">
          <p className="font-bold">Home Banners table not found yet.</p>
          <p className="mt-1">
            Run <code>supabase/migrations/012_home_banners.sql</code> in Supabase SQL Editor to manage dynamic
            homepage banners here. Meanwhile, VECTR renders the default campaign slides automatically.
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={banners}
          keyExtractor={(b) => b.id}
          isLoading={loading}
          emptyMessage="No campaign banners configured yet."
          headerActions={
            <button type="button" onClick={openCreate} className="btn-primary gap-1.5 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Banner
            </button>
          }
        />
      )}

      {loading && schemaMissing && (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {modalOpen && (
        <div className="vectr-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="vectr-scale-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {editingId ? 'Edit Home Banner' : 'New Campaign Banner'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[var(--color-primary)]">
                  {modalError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Placement
                  </label>
                  <AsyncSelect
                    loadOptions={async () => ({ data: PLACEMENT_OPTIONS })}
                    searchable={false}
                    clearable={false}
                    value={PLACEMENT_OPTIONS.find((o) => o.id === placement) ?? PLACEMENT_OPTIONS[0]}
                    onChange={(opt) => {
                      if (opt && !Array.isArray(opt)) {
                        setPlacement(opt.id === 'mid_promo' ? 'mid_promo' : 'hero');
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Color Theme
                  </label>
                  <AsyncSelect
                    loadOptions={async () => ({ data: THEME_OPTIONS })}
                    searchable={false}
                    clearable={false}
                    value={THEME_OPTIONS.find((o) => o.id === theme) ?? THEME_OPTIONS[0]}
                    onChange={(opt) => {
                      if (opt && !Array.isArray(opt)) {
                        setTheme(opt.id === 'crimson' ? 'crimson' : opt.id === 'light' ? 'light' : 'dark');
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Eyebrow Tag
                </label>
                <input
                  value={eyebrow}
                  onChange={(e) => setEyebrow(e.target.value)}
                  placeholder="SEASON 04 · 3D STUDIO DROP"
                  className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Headline *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="CRAFTED IN 3D. ENGINEERED FOR INDIA."
                  className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Subtitle
                </label>
                <textarea
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Badge Pill
                  </label>
                  <input
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="LIMITED EDITION"
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Promo Code Chip
                  </label>
                  <input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="VECTR10"
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Primary CTA Label *
                  </label>
                  <input
                    required
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Primary CTA Link *
                  </label>
                  <input
                    required
                    value={ctaHref}
                    onChange={(e) => setCtaHref(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Secondary CTA Label
                  </label>
                  <input
                    value={secondaryLabel}
                    onChange={(e) => setSecondaryLabel(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Secondary CTA Link
                  </label>
                  <input
                    value={secondaryHref}
                    onChange={(e) => setSecondaryHref(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Visual Image URL
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <ImagePlus className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-muted)]" />
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/images/kix-trainer.jpg"
                      className="w-full rounded-lg border border-[var(--color-border)] py-2 pr-3 pl-9 font-mono"
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-2 font-semibold hover:border-[var(--color-ink-strong)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? 'Uploading…' : 'Upload'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.avif"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                  />
                </div>
                <label className="flex items-center gap-2 pt-5 font-semibold text-[var(--color-ink-strong)]">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-border)]"
                  />
                  Banner Active on Homepage
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-outline px-4 py-2">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary px-6 py-2">
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
