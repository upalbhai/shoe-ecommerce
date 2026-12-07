import { readApiError } from '../lib/apiError';
import { useState } from 'react';
import { Check, Copy, ExternalLink, Trash2 } from 'lucide-react';

export interface SavedDesignItem {
  id: string;
  product_slug: string;
  product_name: string;
  design_code: string;
  colors: { tint?: string; name?: string };
  created_at: string;
}

interface SavedDesignsClientProps {
  initialDesigns: SavedDesignItem[];
}

export default function SavedDesignsClient({ initialDesigns }: SavedDesignsClientProps) {
  const [designs, setDesigns] = useState<SavedDesignItem[]>(initialDesigns);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SavedDesignItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCopy(item: SavedDesignItem) {
    try {
      const shareUrl = `${window.location.origin}/products/${item.product_slug}?code=${encodeURIComponent(item.design_code)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleConfirmDelete(item: SavedDesignItem) {
    const prev = designs;
    setConfirmDelete(null);
    setError(null);
    setDesigns((list) => list.filter((d) => d.id !== item.id));

    fetch('/api/designs', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Delete failed'));
      })
      .catch(() => {
        setDesigns(prev);
        setError('Could not delete design. Please try again.');
      });
  }

  if (designs.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-14 text-center">
        <h3 className="font-display mt-3 text-2xl font-black text-[var(--color-ink-strong)]">
          No saved 3D builds yet
        </h3>
        <p className="mt-1 text-xs text-[var(--color-muted)]">
          Customize any sneaker in 3D and click Save Design to keep your colorway code here.
        </p>
        <a href="/explore" className="btn-primary mt-5 text-xs">
          Launch 3D Studio
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-[var(--color-primary)]">
          {error}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {designs.map((d) => {
          const tint = d.colors?.tint || '#FFFFFF';
          const colorName = d.colors?.name || tint;
          const dateLabel = new Date(d.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          return (
            <article
              key={d.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-white transition hover:border-[var(--color-ink-strong)]"
            >
              <div className="relative flex h-40 items-center justify-center overflow-hidden bg-[var(--color-surface)]">
                <img
                  src="/images/kix-trainer.jpg"
                  alt={d.product_name}
                  className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:scale-105"
                />
                <span
                  className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full border border-black/10 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink-strong)] shadow-sm"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/20"
                    style={{ backgroundColor: tint }}
                  />
                  {colorName}
                </span>

                <button
                  type="button"
                  onClick={() => setConfirmDelete(d)}
                  aria-label={`Delete ${d.design_code}`}
                  className="absolute top-3 right-3 rounded-full bg-white/95 p-1.5 text-[var(--color-muted)] shadow-sm hover:text-[var(--color-primary)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                      {d.product_name}
                    </h3>
                    <span className="text-[11px] text-[var(--color-muted)]">{dateLabel}</span>
                  </div>

                  <div className="mt-2 flex items-center justify-between rounded-lg bg-[var(--color-surface)] px-3 py-2">
                    <span className="font-mono text-xs font-bold text-[var(--color-ink-strong)]">
                      {d.design_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(d)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-ink)] hover:text-[var(--color-primary)]"
                    >
                      {copiedId === d.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Share
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <a
                  href={`/products/${d.product_slug}?code=${encodeURIComponent(d.design_code)}`}
                  className="btn-dark mt-4 w-full py-2.5 text-xs"
                >
                  Open in 3D Studio
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
              Remove saved design?
            </h3>
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Remove <span className="font-mono font-semibold text-[var(--color-ink-strong)]">{confirmDelete.design_code}</span> ({confirmDelete.product_name}) from your saved builds?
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
                onClick={() => handleConfirmDelete(confirmDelete)}
                className="btn-primary px-4 py-2 text-xs"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
