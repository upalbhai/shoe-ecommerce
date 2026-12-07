import { useEffect, useState, type SyntheticEvent } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { Check, ExternalLink } from 'lucide-react';
import { normalizeCmsContentToHtml } from '../lib/cmsHtml';
import { Skeleton } from './ui/skeleton';

interface CmsPage {
  slug: string;
  title: string;
  body: string;
}

export default function AdminCmsTab() {
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>('shipping');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/cms')
      .then((r) => r.json())
      .then((j) => {
        if (Array.isArray(j.items) && j.items.length > 0) {
          const normalized = (j.items as CmsPage[]).map((p) => ({
            ...p,
            body: normalizeCmsContentToHtml(p.body),
          }));
          setPages(normalized);
          setActiveSlug(normalized[0].slug);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentPage = pages.find((p) => p.slug === activeSlug) ?? pages[0] ?? null;

  async function handleSave(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!currentPage) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/cms', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentPage),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save policy page');
      setSavedSlug(currentPage.slug);
      setTimeout(() => setSavedSlug(null), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--color-border)] bg-white p-3">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
        </div>
        <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-white p-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-96 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (pages.length === 0 || !currentPage) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6 text-xs text-[var(--color-muted)]">
        Run <code>supabase/migrations/010_cms_pages.sql</code> in Supabase SQL Editor to edit policy pages.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Policy Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-white p-3">
        <div className="flex flex-wrap gap-2">
          {pages.map((p) => {
            const active = p.slug === currentPage.slug;
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => {
                  setActiveSlug(p.slug);
                  setError(null);
                }}
                className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize transition ${
                  active
                    ? 'bg-[var(--color-ink-strong)] text-white'
                    : 'bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-neutral-200/70'
                }`}
              >
                {p.slug}
              </button>
            );
          })}
        </div>

        <a
          href={`/policies/${currentPage.slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
        >
          Preview /policies/{currentPage.slug}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* TinyMCE Rich-Text Editor Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-xl border border-[var(--color-border)] bg-white p-6 text-xs"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase text-[var(--color-primary)]">
              /policies/{currentPage.slug}
            </p>
            <h2 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
              Edit Policy Content
            </h2>
          </div>

          {savedSlug === currentPage.slug && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved Changes
            </span>
          )}
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-[var(--color-ink-strong)]">
            Page Title
          </label>
          <input
            required
            value={currentPage.title}
            onChange={(e) =>
              setPages((list) =>
                list.map((p) => (p.slug === currentPage.slug ? { ...p, title: e.target.value } : p)),
              )
            }
            className="w-full rounded-lg border border-[var(--color-border)] px-3.5 py-2.5 text-sm font-bold text-[var(--color-ink-strong)] outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-[var(--color-ink-strong)]">
            Policy Content (TinyMCE Editor)
          </label>
          <Editor
            key={currentPage.slug}
            tinymceScriptSrc="/tinymce/tinymce.min.js"
            licenseKey="gpl"
            value={currentPage.body}
            onEditorChange={(content) =>
              setPages((list) =>
                list.map((p) => (p.slug === currentPage.slug ? { ...p, body: content } : p)),
              )
            }
            init={{
              base_url: '/tinymce',
              suffix: '.min',
              height: 400,
              menubar: false,
              branding: false,
              promotion: false,
              plugins: ['lists', 'link', 'autolink', 'table', 'code', 'wordcount'],
              toolbar:
                'undo redo | blocks | bold italic underline | bullist numlist | link table | removeformat code',
              content_style:
                'body { font-family: system-ui, -apple-system, sans-serif; font-size: 14px; color: #303030; line-height: 1.6; }',
            }}
          />
        </div>

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 font-medium text-[var(--color-primary)]">
            {error}
          </p>
        )}

        <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-6 py-2.5 text-xs disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Page'}
          </button>
        </div>
      </form>
    </div>
  );
}
