import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'public-inquiries', limit: 8, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  try {
    const body = await request.json();
    const name = String(body?.name ?? '').trim().slice(0, 120);
    const email = String(body?.email ?? '').trim().slice(0, 160);
    const subject = String(body?.subject ?? '').trim().slice(0, 180);
    const message = String(body?.message ?? '').trim().slice(0, 2000);
    const productSlug = body?.productSlug ? String(body.productSlug).trim().slice(0, 120) : null;
    const designCode = body?.designCode ? String(body.designCode).trim().slice(0, 60) : null;

    if (!name || !email || !subject || !message) {
      return new Response(
        JSON.stringify({ error: 'Name, email, subject, and message are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('inquiries')
      .insert({
        user_id: locals.user?.id ?? null,
        name,
        email,
        subject,
        product_slug: productSlug,
        design_code: designCode,
        message,
        status: 'new',
      })
      .select('id, created_at')
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    return new Response(JSON.stringify({ ok: true, inquiry: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to submit inquiry' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};
