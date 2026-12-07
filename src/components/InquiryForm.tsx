import { useState, type SyntheticEvent } from 'react';
import { Check, Send } from 'lucide-react';
import AsyncSelect from './ui/AsyncSelect';

interface InquiryFormProps {
  defaultEmail?: string | null;
  defaultProductSlug?: string | null;
  defaultDesignCode?: string | null;
}

export default function InquiryForm({
  defaultEmail,
  defaultProductSlug,
  defaultDesignCode,
}: InquiryFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(defaultEmail ?? '');
  const [subject, setSubject] = useState(
    defaultDesignCode ? `Custom build question (${defaultDesignCode})` : '',
  );
  const [productSlug, setProductSlug] = useState(defaultProductSlug ?? '');
  const [designCode, setDesignCode] = useState(defaultDesignCode ?? '');
  const [message, setMessage] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          subject,
          productSlug: productSlug || null,
          designCode: designCode || null,
          message,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit inquiry');
      setSubmittedId(json.inquiry?.id || 'sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send inquiry');
    }
  }

  if (submittedId) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-[var(--color-border)] bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <Check className="h-5 w-5" />
        </div>
        <h2 className="font-display mt-4 text-3xl font-black text-[var(--color-ink-strong)]">
          Inquiry Received
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Thanks for reaching out to VECTR. Our team will reply to <span className="font-semibold text-[var(--color-ink-strong)]">{email}</span> shortly.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <a href="/explore" className="btn-primary text-xs">Explore Sneakers</a>
          <button
            type="button"
            onClick={() => {
              setSubmittedId(null);
              setMessage('');
            }}
            className="btn-outline text-xs"
          >
            Send Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-xl space-y-5 rounded-xl border border-[var(--color-border)] bg-white p-6 sm:p-8"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary)]">
          Custom Support &amp; Bulk Orders
        </p>
        <h1 className="font-display mt-1 text-4xl font-black text-[var(--color-ink-strong)]">
          Send an Inquiry
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Questions about sizing, bulk team orders, or a custom 3D Design Code? Message us directly.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold">Your Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rohan Verma"
            className="w-full rounded-xl border border-[var(--color-border)] px-3.5 py-2 text-xs outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[var(--color-border)] px-3.5 py-2 text-xs outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold">Sneaker Model (Optional)</label>
          <AsyncSelect
            placeholder="Select sneaker..."
            clearable
            pageSize={15}
            value={productSlug ? { _id: productSlug, id: productSlug, name: productSlug } : null}
            loadOptions={async ({ page, limit, search }) => {
              const qs = new URLSearchParams({
                page: String(page),
                limit: String(limit),
                search: search ?? '',
              });
              const res = await fetch(`/api/products?${qs.toString()}`);
              return res.json();
            }}
            onChange={(opt) => {
              if (!opt || Array.isArray(opt)) setProductSlug('');
              else setProductSlug(String(opt.slug ?? opt.name ?? ''));
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">Design Code (Optional)</label>
          <input
            value={designCode}
            onChange={(e) => setDesignCode(e.target.value)}
            placeholder="VECTR-TR01-8B1D1D"
            className="w-full rounded-xl border border-[var(--color-border)] px-3.5 py-2 font-mono text-xs outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold">Subject</label>
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Team order for 15 custom pairs"
          className="w-full rounded-xl border border-[var(--color-border)] px-3.5 py-2 text-xs outline-none focus:border-[var(--color-ink-strong)]"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold">Message</label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share sizing needs, custom color details, or order questions..."
          className="w-full rounded-xl border border-[var(--color-border)] px-3.5 py-2.5 text-xs outline-none focus:border-[var(--color-ink-strong)]"
        />
      </div>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-[var(--color-primary)]">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary w-full py-3.5 text-xs">
        <Send className="h-3.5 w-3.5" />
        Submit Inquiry
      </button>
    </form>
  );
}
