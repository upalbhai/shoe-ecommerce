import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { recordAdminAudit } from '../../../lib/audit';
import { invalidateCache } from '../../../lib/cache';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const BANNER_COLS =
  'id, slug, placement, theme, eyebrow, title, subtitle, badge_text, promo_code, cta_label, cta_href, secondary_cta_label, secondary_cta_href, image_url, sort_order, active, starts_at, ends_at, created_at, updated_at';

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-banners', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'banners');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('home_banners')
    .select(BANNER_COLS)
    .order('placement', { ascending: true })
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('home_banners') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-banners', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'banners');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const title = String(body?.title ?? '').trim();
    const slug = normalizeSlug(String(body?.slug || title));

    if (!title || !slug) {
      return new Response(JSON.stringify({ error: 'Title and slug are required.' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('home_banners')
      .insert({
        slug,
        placement: body?.placement === 'mid_promo' ? 'mid_promo' : 'hero',
        theme: ['dark', 'crimson', 'light'].includes(body?.theme) ? body.theme : 'dark',
        eyebrow: typeof body?.eyebrow === 'string' ? body.eyebrow.trim() || null : null,
        title,
        subtitle: typeof body?.subtitle === 'string' ? body.subtitle.trim() || null : null,
        badge_text: typeof body?.badge_text === 'string' ? body.badge_text.trim() || null : null,
        promo_code: typeof body?.promo_code === 'string' ? body.promo_code.trim().toUpperCase() || null : null,
        cta_label: String(body?.cta_label ?? 'Explore Drops').trim() || 'Explore Drops',
        cta_href: String(body?.cta_href ?? '/explore').trim() || '/explore',
        secondary_cta_label:
          typeof body?.secondary_cta_label === 'string' ? body.secondary_cta_label.trim() || null : null,
        secondary_cta_href:
          typeof body?.secondary_cta_href === 'string' ? body.secondary_cta_href.trim() || null : null,
        image_url: typeof body?.image_url === 'string' ? body.image_url.trim() || null : null,
        sort_order: Number.isFinite(Number(body?.sort_order)) ? Number(body.sort_order) : 1,
        active: body?.active === undefined ? true : Boolean(body.active),
        starts_at: body?.starts_at ? new Date(String(body.starts_at)).toISOString() : null,
        ends_at: body?.ends_at ? new Date(String(body.ends_at)).toISOString() : null,
      })
      .select(BANNER_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('home-banners-active');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'create_banner',
      entityType: 'home_banner',
      entityId: data.id,
      details: { slug: data.slug, placement: data.placement },
    });

    return new Response(JSON.stringify({ banner: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not create banner' }),
      { status: 500 },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-banners', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'banners');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Banner id is required.' }), { status: 400 });
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body?.title === 'string') patch.title = body.title.trim();
    if (typeof body?.slug === 'string') patch.slug = normalizeSlug(body.slug);
    if (body?.placement === 'hero' || body?.placement === 'mid_promo') patch.placement = body.placement;
    if (['dark', 'crimson', 'light'].includes(body?.theme)) patch.theme = body.theme;
    if (body?.eyebrow !== undefined) patch.eyebrow = typeof body.eyebrow === 'string' ? body.eyebrow.trim() || null : null;
    if (body?.subtitle !== undefined) patch.subtitle = typeof body.subtitle === 'string' ? body.subtitle.trim() || null : null;
    if (body?.badge_text !== undefined) patch.badge_text = typeof body.badge_text === 'string' ? body.badge_text.trim() || null : null;
    if (body?.promo_code !== undefined) patch.promo_code = typeof body.promo_code === 'string' ? body.promo_code.trim().toUpperCase() || null : null;
    if (typeof body?.cta_label === 'string') patch.cta_label = body.cta_label.trim() || 'Shop Now';
    if (typeof body?.cta_href === 'string') patch.cta_href = body.cta_href.trim() || '/explore';
    if (body?.secondary_cta_label !== undefined) {
      patch.secondary_cta_label =
        typeof body.secondary_cta_label === 'string' ? body.secondary_cta_label.trim() || null : null;
    }
    if (body?.secondary_cta_href !== undefined) {
      patch.secondary_cta_href =
        typeof body.secondary_cta_href === 'string' ? body.secondary_cta_href.trim() || null : null;
    }
    if (body?.image_url !== undefined) {
      patch.image_url = typeof body.image_url === 'string' ? body.image_url.trim() || null : null;
    }
    if (body?.sort_order !== undefined && Number.isFinite(Number(body.sort_order))) {
      patch.sort_order = Number(body.sort_order);
    }
    if (typeof body?.active === 'boolean') patch.active = body.active;
    if (body?.starts_at !== undefined) {
      patch.starts_at = body.starts_at ? new Date(String(body.starts_at)).toISOString() : null;
    }
    if (body?.ends_at !== undefined) {
      patch.ends_at = body.ends_at ? new Date(String(body.ends_at)).toISOString() : null;
    }

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('home_banners')
      .update(patch)
      .eq('id', id)
      .select(BANNER_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('home-banners-active');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'update_banner',
      entityType: 'home_banner',
      entityId: id,
      details: { slug: data.slug, active: data.active },
    });

    return new Response(JSON.stringify({ banner: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Update failed' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-banners', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'banners');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) return new Response(JSON.stringify({ error: 'Banner id is required.' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('home_banners').delete().eq('id', id);
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('home-banners-active');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'delete_banner',
      entityType: 'home_banner',
      entityId: id,
    });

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
