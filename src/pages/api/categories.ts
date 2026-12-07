import type { APIRoute } from 'astro';
import { DEFAULT_CATEGORIES } from '../../data/mock';
import { getCached } from '../../lib/cache';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'public-categories', limit: 90, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page') ?? 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(url.searchParams.get('limit') ?? 20))));
  const search = url.searchParams.get('search')?.trim() ?? '';

  const cacheKey = `categories:p=${page}:l=${limit}:q=${search.toLowerCase()}`;

  const payload = await getCached(cacheKey, 30_000, async () => {
    const fallback = () => {
      const q = search.toLowerCase();
      const list = DEFAULT_CATEGORIES.filter((c) => !q || c.name.toLowerCase().includes(q));
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const from = (page - 1) * limit;
      const slice = list.slice(from, from + limit).map((c) => ({
        _id: c.id,
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
      }));
      return { data: slice, meta: { pagination: { page, limit, total, totalPages } } };
    };

    try {
      const admin = getAdminSupabase();
      let query = admin
        .from('categories')
        .select('id, slug, name, description, sort_order', { count: 'exact' })
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });

      if (search) {
        query = query.or(`name.ilike.%${search}%,slug.ilike.%${search}%`);
      }

      const from = (page - 1) * limit;
      const { data, count, error } = await query.range(from, from + limit - 1);

      if (error || (!data?.length && !search && page === 1)) {
        return fallback();
      }

      const total = count ?? 0;
      const mapped = (data ?? []).map((c) => ({
        _id: String(c.id),
        id: String(c.id),
        slug: String(c.slug),
        name: String(c.name),
        description: c.description ? String(c.description) : null,
      }));

      return {
        data: mapped,
        meta: {
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        },
      };
    } catch {
      return fallback();
    }
  });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
      ...rl.headers,
    },
  });
};
