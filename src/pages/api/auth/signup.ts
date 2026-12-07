import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getServerSupabase } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'auth-signup', limit: 10, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const { email, password, fullName } = await request.json();
    if (!email || !password) {
      return new Response(JSON.stringify({ error: 'Email and password are required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const supabase = getServerSupabase(request, cookies);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: fullName ? { data: { full_name: fullName } } : undefined,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    return new Response(
      JSON.stringify({
        user: data.user ? { id: data.user.id, email: data.user.email } : null,
        needsEmailConfirm: !data.session,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Sign-up failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
