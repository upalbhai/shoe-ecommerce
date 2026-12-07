import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { recordAdminAudit } from '../../../lib/audit';
import { computeReadingTime } from '../../../lib/blogs';
import { invalidateCache } from '../../../lib/cache';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const BLOG_COLS =
  'id, title, slug, excerpt, content, cover_image, status, published_at, author_name, tags, seo_title, seo_description, focus_keyword, reading_time, created_at, updated_at';

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-blogs', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'blogs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('blogs')
    .select(BLOG_COLS)
    .order('created_at', { ascending: false });

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('blogs') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-blogs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'blogs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const title = String(body?.title ?? '').trim();
    const slug = normalizeSlug(String(body?.slug || title));
    const content = String(body?.content ?? '').trim();

    if (!title || !slug) {
      return new Response(JSON.stringify({ error: 'Title and slug are required.' }), { status: 400 });
    }

    const status = ['draft', 'published', 'archived'].includes(body?.status) ? body.status : 'draft';
    const tags = Array.isArray(body?.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : String(body?.tags ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('blogs')
      .insert({
        title,
        slug,
        excerpt: typeof body?.excerpt === 'string' ? body.excerpt.trim() || null : null,
        content,
        cover_image: typeof body?.cover_image === 'string' ? body.cover_image.trim() || null : null,
        status,
        published_at: status === 'published' ? new Date().toISOString() : null,
        author_name: typeof body?.author_name === 'string' ? body.author_name.trim() || 'VECTR Studio' : 'VECTR Studio',
        tags,
        seo_title: typeof body?.seo_title === 'string' ? body.seo_title.trim() || null : null,
        seo_description: typeof body?.seo_description === 'string' ? body.seo_description.trim() || null : null,
        focus_keyword: typeof body?.focus_keyword === 'string' ? body.focus_keyword.trim() || null : null,
        reading_time: computeReadingTime(content),
      })
      .select(BLOG_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('blogs-published');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'create_blog',
      entityType: 'blog',
      entityId: data.id,
      details: { slug: data.slug, status: data.status },
    });

    return new Response(JSON.stringify({ blog: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not create blog' }),
      { status: 500 },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-blogs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'blogs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) return new Response(JSON.stringify({ error: 'Blog id is required.' }), { status: 400 });

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body?.title === 'string') patch.title = body.title.trim();
    if (typeof body?.slug === 'string') patch.slug = normalizeSlug(body.slug);
    if (body?.excerpt !== undefined) patch.excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() || null : null;
    if (typeof body?.content === 'string') {
      patch.content = body.content;
      patch.reading_time = computeReadingTime(body.content);
    }
    if (body?.cover_image !== undefined) {
      patch.cover_image = typeof body.cover_image === 'string' ? body.cover_image.trim() || null : null;
    }
    if (['draft', 'published', 'archived'].includes(body?.status)) {
      patch.status = body.status;
      if (body.status === 'published') patch.published_at = new Date().toISOString();
    }
    if (typeof body?.author_name === 'string') patch.author_name = body.author_name.trim() || 'VECTR Studio';
    if (body?.tags !== undefined) {
      patch.tags = Array.isArray(body.tags)
        ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
        : String(body.tags ?? '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
    }
    if (body?.seo_title !== undefined) patch.seo_title = typeof body.seo_title === 'string' ? body.seo_title.trim() || null : null;
    if (body?.seo_description !== undefined) patch.seo_description = typeof body.seo_description === 'string' ? body.seo_description.trim() || null : null;
    if (body?.focus_keyword !== undefined) patch.focus_keyword = typeof body.focus_keyword === 'string' ? body.focus_keyword.trim() || null : null;

    const admin = getAdminSupabase();
    const { data, error } = await admin
      .from('blogs')
      .update(patch)
      .eq('id', id)
      .select(BLOG_COLS)
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('blogs-published');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'update_blog',
      entityType: 'blog',
      entityId: id,
      details: { slug: data.slug, status: data.status },
    });

    return new Response(JSON.stringify({ blog: data }), {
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
  const rl = checkRateLimit(request, { keyPrefix: 'admin-blogs', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'blogs');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) return new Response(JSON.stringify({ error: 'Blog id is required.' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('blogs').delete().eq('id', id);
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });

    invalidateCache('blogs-published');
    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'delete_blog',
      entityType: 'blog',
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
