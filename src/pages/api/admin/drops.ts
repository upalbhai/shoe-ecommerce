import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const DROP_COLS =
  'id, slug, title, subtitle, product_slug, image_url, launch_at, status, vip_early_access, created_at';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-drops', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'drops');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const [dropsRes, subsRes, alertsRes] = await Promise.all([
    admin.from('drops').select(DROP_COLS).order('launch_at', { ascending: true }),
    admin.from('newsletter_subscribers').select('id', { count: 'exact', head: true }),
    admin.from('stock_alerts').select('id', { count: 'exact', head: true }).eq('notified', false),
  ]);

  if (dropsRes.error) {
    return new Response(JSON.stringify({ error: dropsRes.error.message }), {
      status: dropsRes.error.message.includes('drops') ? 503 : 500,
    });
  }

  return new Response(
    JSON.stringify({
      items: dropsRes.data ?? [],
      subscribersCount: subsRes.count ?? 0,
      alertsCount: alertsRes.count ?? 0,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
  );
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-drops', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'drops');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const title = String(body?.title ?? '').trim();
    const slug = String(body?.slug || title)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    const productSlug = String(body?.product_slug ?? 'kix-trainer').trim();
    const launchAt = body?.launch_at ? new Date(String(body.launch_at)).toISOString() : null;

    if (!title || !slug || !launchAt) {
      return new Response(JSON.stringify({ error: 'Title, slug, and launch date are required.' }), {
        status: 400,
      });
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('drops')
      .insert({
        slug,
        title,
        subtitle: typeof body?.subtitle === 'string' ? body.subtitle.trim() || null : null,
        product_slug: productSlug,
        image_url: typeof body?.image_url === 'string' ? body.image_url.trim() || null : '/images/kix-trainer.jpg',
        launch_at: launchAt,
        status: ['upcoming', 'live', 'sold_out'].includes(body?.status) ? body.status : 'upcoming',
        vip_early_access: Boolean(body?.vip_early_access),
      })
      .select(DROP_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ drop: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not create drop' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-drops', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'drops');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const { id } = await request.json();
    if (!id) return new Response(JSON.stringify({ error: 'Drop id required' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('drops').delete().eq('id', String(id));
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Delete failed' }),
      { status: 500 },
    );
  }
};
