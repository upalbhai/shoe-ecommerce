import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

export const POST: APIRoute = async ({ request }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'newsletter', limit: 20, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const source = String(body?.source ?? 'footer').trim().slice(0, 30);

    if (!email || !email.includes('@')) {
      return new Response(JSON.stringify({ error: 'Enter a valid email address.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const admin = getAdminSupabase();
    const { error } = await admin
      .from('newsletter_subscribers')
      .upsert({ email, source }, { onConflict: 'email', ignoreDuplicates: true });

    if (error) {
      return new Response(
        JSON.stringify({
          error: error.message.includes('newsletter_subscribers')
            ? 'Run migration 007 in Supabase to enable newsletter signups.'
            : error.message,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Newsletter signup failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
