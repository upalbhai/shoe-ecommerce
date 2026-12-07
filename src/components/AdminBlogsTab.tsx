import { useEffect, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { ExternalLink, ImagePlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { DataTable, type ColumnDef } from './ui/DataTable';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

interface AdminBlogRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  author_name: string;
  tags: string[];
  seo_title: string | null;
  seo_description: string | null;
  focus_keyword: string | null;
  reading_time: number;
}

const STATUS_OPTIONS: StatusOption<'draft' | 'published' | 'archived'>[] = [
  { value: 'draft', label: 'Draft', badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200', dotClass: 'bg-neutral-500' },
  { value: 'published', label: 'Published', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'archived', label: 'Archived', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
];

export default function AdminBlogsTab() {
  const [blogs, setBlogs] = useState<AdminBlogRow[]>([]);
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
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('/images/kix-trainer.jpg');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft');
  const [authorName, setAuthorName] = useState('VECTR Studio');
  const [tagsText, setTagsText] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');

  function notify(msg: string, err = false) {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 2800);
  }

  async function loadBlogs() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/blogs');
      if (res.status === 503) {
        setSchemaMissing(true);
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      setSchemaMissing(false);
      if (Array.isArray(json.items)) setBlogs(json.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBlogs();
  }, []);

  function openCreate() {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setExcerpt('');
    setContent('');
    setCoverImage('/images/kix-trainer.jpg');
    setStatus('published');
    setAuthorName('VECTR Studio');
    setTagsText('3D Studio, Sneaker Culture');
    setSeoTitle('');
    setSeoDescription('');
    setFocusKeyword('');
    setModalError(null);
    setModalOpen(true);
  }

  function openEdit(b: AdminBlogRow) {
    setEditingId(b.id);
    setTitle(b.title);
    setSlug(b.slug);
    setExcerpt(b.excerpt ?? '');
    setContent(b.content ?? '');
    setCoverImage(b.cover_image ?? '/images/kix-trainer.jpg');
    setStatus(b.status);
    setAuthorName(b.author_name || 'VECTR Studio');
    setTagsText(Array.isArray(b.tags) ? b.tags.join(', ') : '');
    setSeoTitle(b.seo_title ?? '');
    setSeoDescription(b.seo_description ?? '');
    setFocusKeyword(b.focus_keyword ?? '');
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
      if (json.url) setCoverImage(String(json.url));
      notify('Cover image uploaded');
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
      const res = await fetch('/api/admin/blogs', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim(),
          slug: slug.trim() || undefined,
          excerpt: excerpt.trim() || null,
          content,
          cover_image: coverImage.trim() || null,
          status,
          author_name: authorName.trim() || 'VECTR Studio',
          tags: tagsText,
          seo_title: seoTitle.trim() || null,
          seo_description: seoDescription.trim() || null,
          focus_keyword: focusKeyword.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setModalOpen(false);
      notify(editingId ? 'Article updated' : 'Article created');
      await loadBlogs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      setModalError(msg);
      notify(msg, true);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setBlogs((list) => list.filter((x) => x.id !== id));
    await fetch('/api/admin/blogs', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    notify('Article deleted');
  }

  const columns: ColumnDef<AdminBlogRow>[] = [
    {
      id: 'article',
      header: 'Article',
      render: (b) => (
        <div className="flex items-center gap-3">
          <img
            src={b.cover_image || '/images/kix-trainer.jpg'}
            alt={b.title}
            className="h-11 w-16 shrink-0 rounded-lg border border-[var(--color-border)] object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-black text-[var(--color-ink-strong)]">
              {b.title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--color-muted)]">
              /blog/{b.slug} · {b.reading_time} min read
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (b) => (
        <StatusSelect
          value={b.status}
          options={STATUS_OPTIONS}
          ariaLabel={`Status for ${b.title}`}
          onChange={async (next) => {
            setBlogs((list) => list.map((x) => (x.id === b.id ? { ...x, status: next } : x)));
            await fetch('/api/admin/blogs', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: b.id, status: next }),
            });
            notify(`Marked ${next}`);
          }}
        />
      ),
    },
    {
      id: 'tags',
      header: 'Tags',
      render: (b) => (
        <div className="flex flex-wrap gap-1">
          {(b.tags ?? []).slice(0, 3).map((t) => (
            <span
              key={t}
              className="rounded bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink)]"
            >
              {t}
            </span>
          ))}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (b) => (
        <div className="inline-flex items-center gap-1.5">
          {b.status === 'published' && (
            <a
              href={`/blog/${b.slug}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:border-[var(--color-ink-strong)] hover:text-[var(--color-ink-strong)]"
              title="View live post"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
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
          <p className="font-bold">Blogs table not found yet.</p>
          <p className="mt-1">
            Run <code>supabase/migrations/015_blogs.sql</code> in Supabase SQL Editor to create and manage
            VECTR Journal articles.
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={blogs}
          keyExtractor={(b) => b.id}
          isLoading={loading}
          emptyMessage="No blog articles yet."
          headerActions={
            <button type="button" onClick={openCreate} className="btn-primary gap-1.5 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              New Article
            </button>
          }
        />
      )}

      {modalOpen && (
        <div className="vectr-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="vectr-scale-in max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {editingId ? 'Edit Journal Article' : 'New Journal Article'}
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
                    Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="How Deterministic 3D Design Codes Work"
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    URL Slug
                  </label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated-from-title"
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Excerpt
                </label>
                <textarea
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Short 1-2 sentence summary for the journal grid..."
                  className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Status
                  </label>
                  <StatusSelect
                    value={status}
                    options={STATUS_OPTIONS}
                    ariaLabel="Article status"
                    onChange={setStatus}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Author
                  </label>
                  <input
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Tags (comma separated)
                  </label>
                  <input
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="3D Studio, Sizing, Care"
                    className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Cover Image URL
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <ImagePlus className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--color-muted)]" />
                    <input
                      value={coverImage}
                      onChange={(e) => setCoverImage(e.target.value)}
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

              <div>
                <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                  Article Content (Rich Text)
                </label>
                <Editor
                  tinymceScriptSrc="/tinymce/tinymce.min.js"
                  licenseKey="gpl"
                  value={content}
                  onEditorChange={(val) => setContent(val)}
                  init={{
                    base_url: '/tinymce',
                    suffix: '.min',
                    height: 320,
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

              <div className="grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    SEO Title
                  </label>
                  <input
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    Focus Keyword
                  </label>
                  <input
                    value={focusKeyword}
                    onChange={(e) => setFocusKeyword(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold uppercase text-[var(--color-muted)]">
                    SEO Description
                  </label>
                  <input
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-outline px-4 py-2">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary px-6 py-2">
                  {saving ? 'Saving…' : editingId ? 'Save Article' : 'Publish Article'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
