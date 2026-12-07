import { useState, type SyntheticEvent } from 'react';
import { getBrowserSupabase } from '../lib/supabase';

interface AuthFormProps {
  mode: 'signin' | 'signup';
  nextUrl?: string;
}

export default function AuthForm({ mode, nextUrl = '/account' }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const endpoint = mode === 'signin' ? '/api/auth/signin' : '/api/auth/signup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, fullName: fullName || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      if (data.needsEmailConfirm) {
        setNotice('Check your email to confirm your account, then sign in.');
      } else {
        window.location.href = nextUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    try {
      const supabase = getBrowserSupabase();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextUrl)}`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-lg border border-[var(--color-border)] bg-white p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary)]">
        VECTR Member
      </p>
      <h1 className="font-display mt-1 text-3xl font-black text-[var(--color-ink-strong)]">
        {mode === 'signin' ? 'Sign In' : 'Create Account'}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-muted)]">
        {mode === 'signin'
          ? 'Save your 3D designs and track custom orders.'
          : 'Join VECTR to lock in custom sneaker codes.'}
      </p>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-[var(--color-border)] bg-white py-2.5 text-sm font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        Continue with Google
      </button>

      <div className="my-6 flex items-center gap-3 text-xs text-[var(--color-muted)]">
        <span className="h-px flex-1 bg-[var(--color-border)]" />
        <span>or</span>
        <span className="h-px flex-1 bg-[var(--color-border)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-strong)]">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-md border border-[var(--color-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-ink-strong)]"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-strong)]">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-md border border-[var(--color-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-ink-strong)]">
            Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-md border border-[var(--color-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-ink-strong)]"
          />
        </div>

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-[var(--color-primary)]">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-xs font-medium text-green-800">
            {notice}
          </p>
        )}

        <button type="submit" disabled={loading} className="btn-primary w-full py-3 disabled:opacity-60">
          {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[var(--color-muted)]">
        {mode === 'signin' ? (
          <>
            New to VECTR?{' '}
            <a href="/signup" className="link-underline font-semibold text-[var(--color-ink-strong)]">
              Create an account
            </a>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <a href="/signin" className="link-underline font-semibold text-[var(--color-ink-strong)]">
              Sign in
            </a>
          </>
        )}
      </p>
    </div>
  );
}
