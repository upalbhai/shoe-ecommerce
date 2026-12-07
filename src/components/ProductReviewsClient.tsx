import { useEffect, useState, type SyntheticEvent } from 'react';
import { CheckCircle2, Star, ThumbsUp } from 'lucide-react';

export interface PublicReview {
  id: string;
  product_slug: string;
  author_name: string;
  rating: number;
  title: string | null;
  body: string;
  verified_purchase: boolean;
  helpful_count: number;
  admin_reply: string | null;
  created_at: string;
}

interface ProductReviewsClientProps {
  productSlug: string;
  productName: string;
  isSignedIn: boolean;
}

export default function ProductReviewsClient({
  productSlug,
  productName,
  isSignedIn,
}: ProductReviewsClientProps) {
  const PAGE_SIZE = 5;
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setPage(1);
  }, [productSlug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/reviews?productSlug=${encodeURIComponent(productSlug)}&page=${page}&limit=${PAGE_SIZE}`)
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (Array.isArray(json.reviews)) setReviews(json.reviews);
        setAverageRating(Number(json.averageRating || 0));
        setTotal(Number(json.total || 0));
        setTotalPages(Math.max(1, Number(json.totalPages || 1)));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productSlug, page]);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productSlug, rating, title, body }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not post review');
      if (json.review) {
        const next = [json.review as PublicReview, ...reviews];
        setReviews(next);
        setAverageRating(
          Number((next.reduce((s, r) => s + r.rating, 0) / next.length).toFixed(1)),
        );
      }
      setTitle('');
      setBody('');
      setRating(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleHelpful(id: string) {
    if (votedIds[id]) return;
    setVotedIds((p) => ({ ...p, [id]: true }));
    setReviews((list) =>
      list.map((r) => (r.id === id ? { ...r, helpful_count: r.helpful_count + 1 } : r)),
    );
    await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'helpful', id }),
    }).catch(() => {});
  }

  return (
    <section className="mt-16 border-t border-[var(--color-border)] pt-12">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Community Feedback
          </p>
          <h2 className="font-display text-3xl font-black text-[var(--color-ink-strong)]">
            Reviews &amp; Ratings
          </h2>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-4xl font-black text-[var(--color-ink-strong)]">
                {reviews.length > 0 ? averageRating.toFixed(1) : '—'}
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>

            <div className="mt-4 space-y-1.5 text-xs">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reviews.filter((r) => r.rating === star).length;
                const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-6 font-mono font-semibold">{star}★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200">
                      <div
                        className="h-full rounded-full bg-[var(--color-ink-strong)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right text-[var(--color-muted)]">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {isSignedIn ? (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 rounded-xl border border-[var(--color-border)] bg-white p-5 text-xs"
            >
              <p className="font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                Write a Review
              </p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    aria-label={`Rate ${s} stars`}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        s <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-neutral-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Headline (e.g. True to size & crisp colorway)"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={`How do your ${productName} fit and feel?`}
                className="w-full rounded-md border border-[var(--color-border)] p-3"
              />
              {error && (
                <p className="text-[11px] font-medium text-[var(--color-primary)]">{error}</p>
              )}
              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 text-xs">
                {submitting ? 'Posting...' : 'Post Review'}
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-[var(--color-border)] bg-white p-5 text-xs">
              <p className="text-[var(--color-muted)]">
                Sign in to rate {productName} and earn a Verified Purchase badge.
              </p>
              <a
                href={`/signin?next=${encodeURIComponent(`/products/${productSlug}`)}`}
                className="btn-outline mt-3 inline-flex px-4 py-2 text-xs"
              >
                Sign In to Review
              </a>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {loading ? (
            <p className="text-xs text-[var(--color-muted)]">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
              <p className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                No reviews yet for {productName}
              </p>
              <p className="mt-1.5 max-w-sm text-xs text-[var(--color-muted)]">
                Be the first to share how the fit, cushioning, and custom 3D colorway turned out.
              </p>
            </div>
          ) : (
            reviews.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-[var(--color-border)] bg-white p-5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-bold text-[var(--color-ink-strong)]">
                      {r.author_name}
                    </span>
                    {r.verified_purchase && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--color-muted)]">
                    {new Date(r.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                {r.title && (
                  <p className="mt-2 text-sm font-bold text-[var(--color-ink-strong)]">{r.title}</p>
                )}
                <p className="mt-1 leading-relaxed text-[var(--color-ink)]">{r.body}</p>

                {r.admin_reply && (
                  <div className="mt-3 rounded-lg bg-[var(--color-surface)] p-3 text-[11px]">
                    <span className="font-bold text-[var(--color-ink-strong)]">VECTR Team:</span>{' '}
                    {r.admin_reply}
                  </div>
                )}

                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleHelpful(r.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                      votedIds[r.id]
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                        : 'border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-ink-strong)]'
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    Helpful ({r.helpful_count})
                  </button>
                </div>
              </article>
            ))
          )}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4 text-xs">
              <span className="text-[var(--color-muted)]">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} reviews
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)] disabled:opacity-40"
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }).map((_, i) => {
                  const pNum = i + 1;
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setPage(pNum)}
                      className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                        pNum === page
                          ? 'bg-[var(--color-ink-strong)] text-white'
                          : 'border border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
