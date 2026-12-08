import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getSecretPreviews, setAppSecret } from '../../../lib/secrets';

const ALLOWED_KEYS = new Set([
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'ADMIN_EMAILS',
]);

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-secrets', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'settings');
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { key, value } = await request.json();
    if (!ALLOWED_KEYS.has(key) || typeof value !== 'string' || !value.trim()) {
      return new Response(JSON.stringify({ error: 'Invalid secret key or empty value.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await setAppSecret(key, value.trim());
    const previews = await getSecretPreviews([
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'ADMIN_EMAILS',
    ]);

    return new Response(JSON.stringify({ ok: true, secrets: previews }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save secret' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
