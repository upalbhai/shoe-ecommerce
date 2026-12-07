import type { APIRoute } from 'astro';
import { getPaginatedProducts, getProductsBySlugs, type CatalogSort } from '../../lib/catalog';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';

const VALID_SORTS = new Set<CatalogSort>([
  'featured',
  'newest',
  'price-asc',
  'price-desc',
  'biggest-discount',
]);

export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'public-products', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const slugsParam = url.searchParams.get('slugs')?.trim() ?? '';
  if (slugsParam) {
    const slugs = slugsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const items = await getProductsBySlugs(slugs);
    return new Response(
      JSON.stringify({
        items,
        page: 1,
        pageSize: items.length,
        total: items.length,
        totalPages: 1,
        source: 'supabase',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }

  const page = Number(url.searchParams.get('page') ?? 1);
  const pageSize = Number(url.searchParams.get('limit') ?? url.searchParams.get('pageSize') ?? 8);
  const category = url.searchParams.get('category') ?? 'All';
  const q = url.searchParams.get('search') ?? url.searchParams.get('q') ?? '';
  const onSale = url.searchParams.get('onSale') === 'true';
  const badge = url.searchParams.get('badge') ?? '';
  const rawSort = url.searchParams.get('sort') ?? 'featured';
  const sort: CatalogSort = VALID_SORTS.has(rawSort as CatalogSort)
    ? (rawSort as CatalogSort)
    : 'featured';

  const result = await getPaginatedProducts({
    page,
    pageSize,
    category,
    q,
    onSale,
    badge,
    sort,
  });

  const mappedData = result.items.map((p) => ({
    ...p,
    _id: p.id,
    label: p.name,
  }));

  return new Response(
    JSON.stringify({
      ...result,
      data: mappedData,
      meta: {
        pagination: {
          page: result.page,
          limit: result.pageSize,
          total: result.total,
          totalPages: result.totalPages,
        },
      },
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    },
  );
};
