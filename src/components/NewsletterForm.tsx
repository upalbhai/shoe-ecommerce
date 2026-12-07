import { useState, type SyntheticEvent } from 'react';
import { Check } from 'lucide-react';

interface NewsletterFormProps {
  dark?: boolean;
  source?: string;
}

export default function NewsletterForm({ dark = false, source = 'footer' }: NewsletterFormProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'done' | 'err'>('idle');
  const [msg, setMsg] = useState('');

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('busy');
    setMsg('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), source }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not subscribe');
      setStatus('done');
      setEmail('');
    } catch (err) {
      setStatus('err');
      setMsg(err instanceof Error ? err.message : 'Signup failed');
    }
  }

  if (status === 'done') {
    return (
      <p
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
          dark ? 'text-emerald-300' : 'text-emerald-700'
        }`}
      >
        <Check className="h-4 w-4" />
        You&apos;re on the VECTR Drop List!
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-sm flex-col gap-1.5">
      <div className="flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Drop alerts email..."
          aria-label="Newsletter email"
          className="flex-1 rounded-full border border-[var(--color-border)] bg-white px-3.5 py-2 text-xs text-[var(--color-ink-strong)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-ink-strong)]"
        />
        <button
          type="submit"
          disabled={status === 'busy'}
          className={`rounded-full px-5 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ${
            dark ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-ink-strong)]'
          }`}
        >
          {status === 'busy' ? '...' : 'Join'}
        </button>
      </div>
      {status === 'err' && (
        <p className={`text-[11px] ${dark ? 'text-red-300' : 'text-[var(--color-primary)]'}`}>{msg}</p>
      )}
    </form>
  );
}
