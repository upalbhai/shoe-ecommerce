import type { APIRoute } from 'astro';
import { getCategories, getPaginatedProducts } from '../lib/catalog';

export const GET: APIRoute = async ({ url }) => {
  const origin = url.origin;
  const [{ items: products }, categories] = await Promise.all([
    getPaginatedProducts({ page: 1, pageSize: 24 }),
    getCategories(),
  ]);

  const staticPaths = ['/', '/explore', '/drops', '/inquire', '/wishlist'];
  const urls = [
    ...staticPaths.map((path) => `${origin}${path}`),
    ...categories.map((c) => `${origin}/explore?category=${encodeURIComponent(c.name)}`),
    ...products.map((p) => `${origin}/products/${p.slug}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((loc) => `  <url><loc>${loc.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
