import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getServerSupabase } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'auth-signin', limit: 10, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const { email, password } = await request.json();
    if (!email || !password) {
      return new Response(JSON.stringify({ error: 'Email and password are required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const supabase = getServerSupabase(request, cookies);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    return new Response(JSON.stringify({ user: { id: data.user.id, email: data.user.email } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Sign-in failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
