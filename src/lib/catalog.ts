import { getCached } from './cache';
import {
  DEFAULT_CATEGORIES,
  MOCK_PRODUCTS,
  type Category,
  type Product,
} from '../data/mock';
import { computeTotalStock, normalizeSizeStock } from './inventory';
import { getDiscountPercent, normalizeProductBadge } from './pricing';
import { getAdminSupabase } from './supabase';

function hasSupabaseConfig(): boolean {
  return Boolean(
    import.meta.env.PUBLIC_SUPABASE_URL &&
      import.meta.env.SUPABASE_SERVICE_ROLE_KEY &&
      !String(import.meta.env.PUBLIC_SUPABASE_URL).includes('your-project'),
  );
}

interface ProductRow {
  id: string;
  slug: string;
  sku?: string | null;
  short_code: string;
  name: string;
  subtitle: string | null;
  category: string | null;
  price_paise: number;
  compare_at_price_paise?: number | null;
  badge?: string | null;
  model_url: string | null;
  fallback_image: string | null;
  gallery_images?: string[] | null;
  material?: string | null;
  weight_grams?: number | null;
  gender?: string | null;
  sizes: string[] | null;
  size_stock?: Record<string, number> | null;
  stock_quantity?: number | null;
  presets: { name: string; hex: string }[] | null;
  featured?: boolean | null;
  in_stock: boolean;
}

const PRODUCT_COLUMNS =
  'id, slug, short_code, name, subtitle, category, price_paise, model_url, fallback_image, sizes, presets, in_stock';
const PRODUCT_V2_COLUMNS =
  'id, slug, sku, short_code, name, subtitle, category, price_paise, model_url, fallback_image, sizes, size_stock, stock_quantity, presets, featured, in_stock';
const PRODUCT_FULL_COLUMNS =
  'id, slug, sku, short_code, name, subtitle, category, price_paise, compare_at_price_paise, badge, model_url, fallback_image, gallery_images, material, weight_grams, gender, sizes, size_stock, stock_quantity, presets, featured, in_stock';

function mapRow(row: ProductRow): Product {
  const sizes =
    Array.isArray(row.sizes) && row.sizes.length > 0
      ? row.sizes
      : ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];
  const sizeStock = normalizeSizeStock(sizes, row.size_stock ?? undefined);
  const stockQuantity =
    typeof row.stock_quantity === 'number' ? row.stock_quantity : computeTotalStock(sizeStock);
  const compareAtPricePaise =
    typeof row.compare_at_price_paise === 'number' && row.compare_at_price_paise > row.price_paise
      ? row.compare_at_price_paise
      : null;
  const discountPercent = getDiscountPercent(row.price_paise, compareAtPricePaise);

  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku || `VECTR-${row.short_code || '01'}`,
    shortCode: row.short_code || 'KX01',
    name: row.name,
    subtitle: row.subtitle ?? '',
    category: row.category ?? 'Training',
    pricePaise: row.price_paise,
    compareAtPricePaise,
    discountPercent,
    badge: normalizeProductBadge(row.badge) ?? (discountPercent > 0 ? 'Sale' : null),
    modelUrl: row.model_url ?? '/models/kix-trainer.glb',
    fallbackImage: row.fallback_image ?? '/images/kix-trainer.jpg',
    galleryImages: Array.isArray(row.gallery_images) ? row.gallery_images.filter(Boolean) : [],
    material: row.material ?? 'Engineered Breathable Mesh & TPU',
    weightGrams: typeof row.weight_grams === 'number' ? row.weight_grams : 310,
    gender: row.gender ?? 'Unisex',
    sizes,
    sizeStock,
    stockQuantity,
    presets:
      Array.isArray(row.presets) && row.presets.length > 0
        ? row.presets
        : [{ name: 'Original', hex: '#FFFFFF' }],
    featured: Boolean(row.featured),
    inStock: row.in_stock && stockQuantity > 0,
  };
}

export async function getCategories(): Promise<Category[]> {
  if (!hasSupabaseConfig()) return DEFAULT_CATEGORIES;
  return getCached('categories', 30_000, async () => {
    try {
      const supabase = getAdminSupabase();
      const { data, error } = await supabase
        .from('categories')
        .select('id, slug, name, description, sort_order')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });

      if (error || !data || data.length === 0) return DEFAULT_CATEGORIES;
      return data.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        name: String(c.name),
        description: c.description ? String(c.description) : null,
        sortOrder: Number(c.sort_order ?? 0),
      }));
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });
}

export type CatalogSort = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'biggest-discount';

export interface ProductQueryParams {
  page?: number;
  pageSize?: number;
  category?: string;
  q?: string;
  onSale?: boolean;
  badge?: string;
  sort?: CatalogSort;
}

export interface PaginatedProductsResult {
  items: Product[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  source: 'supabase' | 'mock';
  error?: string;
}

export async function getPaginatedProducts(
  params: ProductQueryParams = {},
): Promise<PaginatedProductsResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.max(1, Math.min(24, Math.floor(params.pageSize ?? 8)));
  const category = params.category && params.category !== 'All' ? params.category : undefined;
  const q = params.q?.trim() || '';
  const onSale = Boolean(params.onSale);
  const badge = params.badge?.trim() || '';
  const sort = params.sort ?? 'featured';

  const filterMock = (): PaginatedProductsResult => {
    const ql = q.toLowerCase();
    let list = MOCK_PRODUCTS.filter((p) => {
      if (category && p.category.toLowerCase() !== category.toLowerCase()) return false;
      if (
        onSale &&
        !(
          (p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise) ||
          p.badge === 'Sale'
        )
      ) {
        return false;
      }
      if (badge && p.badge?.toLowerCase() !== badge.toLowerCase()) return false;
      if (ql && !p.name.toLowerCase().includes(ql) && !p.subtitle.toLowerCase().includes(ql)) {
        return false;
      }
      return true;
    });
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.pricePaise - b.pricePaise);
    else if (sort === 'price-desc') list = [...list].sort((a, b) => b.pricePaise - a.pricePaise);
    else if (sort === 'biggest-discount') {
      list = [...list].sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const from = (safePage - 1) * pageSize;
    return {
      items: list.slice(from, from + pageSize),
      page: safePage,
      pageSize,
      total,
      totalPages,
      source: 'mock',
    };
  };

  if (!hasSupabaseConfig()) return filterMock();

  try {
    const supabase = getAdminSupabase();
    const needsPostFilterOrDiscountSort = onSale || sort === 'biggest-discount';

    const runQuery = async (cols: string, useFullCols: boolean) => {
      let query = supabase.from('products').select(cols, { count: 'exact' });
      if (category) query = query.ilike('category', category);
      if (q) query = query.or(`name.ilike.%${q}%,subtitle.ilike.%${q}%`);
      if (useFullCols && badge) query = query.ilike('badge', badge);

      if (sort === 'price-asc') query = query.order('price_paise', { ascending: true });
      else if (sort === 'price-desc') query = query.order('price_paise', { ascending: false });
      else if (sort === 'newest') query = query.order('created_at', { ascending: false });
      else query = query.order('created_at', { ascending: true });

      if (useFullCols && onSale) {
        query = query.or('compare_at_price_paise.not.is.null,badge.eq.Sale');
      }

      if (useFullCols && needsPostFilterOrDiscountSort) {
        return query.limit(200);
      }

      const from = (page - 1) * pageSize;
      return query.range(from, from + pageSize - 1);
    };

    let res = await runQuery(PRODUCT_FULL_COLUMNS, true);
    if (res.error?.message?.includes('column')) {
      res = await runQuery(PRODUCT_V2_COLUMNS, false);
    }
    if (res.error?.message?.includes('column')) {
      res = await runQuery(PRODUCT_COLUMNS, false);
    }

    if (res.error) return { ...filterMock(), error: res.error.message };

    let mapped = ((res.data as unknown as ProductRow[]) ?? []).map(mapRow);
    if (onSale) {
      mapped = mapped.filter(
        (p) => (p.compareAtPricePaise && p.compareAtPricePaise > p.pricePaise) || p.badge === 'Sale',
      );
    }
    if (sort === 'biggest-discount') {
      mapped = [...mapped].sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
    }

    const total = needsPostFilterOrDiscountSort ? mapped.length : (res.count ?? 0);
    if (total === 0 && !category && !q && !onSale && !badge) return filterMock();

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const pagedItems = needsPostFilterOrDiscountSort
      ? mapped.slice((page - 1) * pageSize, page * pageSize)
      : mapped;

    return {
      items: pagedItems,
      page,
      pageSize,
      total,
      totalPages,
      source: 'supabase',
    };
  } catch (err) {
    return {
      ...filterMock(),
      error: err instanceof Error ? err.message : 'Failed to load catalog',
    };
  }
}

export async function getProducts(): Promise<{
  products: Product[];
  source: 'supabase' | 'mock';
  error?: string;
}> {
  const res = await getPaginatedProducts({ page: 1, pageSize: 24 });
  return { products: res.items, source: res.source, error: res.error };
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  const clean = Array.from(new Set(slugs.map((s) => s.trim()).filter(Boolean))).slice(0, 50);
  if (clean.length === 0) return [];

  if (hasSupabaseConfig()) {
    try {
      const supabase = getAdminSupabase();
      let res = await supabase
        .from('products')
        .select(PRODUCT_FULL_COLUMNS)
        .in('slug', clean);

      if (res.error?.message?.includes('column')) {
        res = (await supabase
          .from('products')
          .select(PRODUCT_V2_COLUMNS)
          .in('slug', clean)) as typeof res;
      }
      if (!res.error && Array.isArray(res.data)) {
        const mapped = (res.data as unknown as ProductRow[]).map(mapRow);
        const bySlug = new Map(mapped.map((p) => [p.slug, p]));
        return clean.map((s) => bySlug.get(s)).filter((p): p is Product => Boolean(p));
      }
    } catch {
      // Fall back to mock below
    }
  }

  return clean
    .map((s) => MOCK_PRODUCTS.find((m) => m.slug === s))
    .filter((p): p is Product => Boolean(p));
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (hasSupabaseConfig()) {
    try {
      const supabase = getAdminSupabase();
      let res = await supabase
        .from('products')
        .select(PRODUCT_FULL_COLUMNS)
        .eq('slug', slug)
        .maybeSingle();

      if (res.error?.message?.includes('column')) {
        res = await supabase
          .from('products')
          .select(PRODUCT_V2_COLUMNS)
          .eq('slug', slug)
          .maybeSingle();
      }
      if (res.error?.message?.includes('column')) {
        res = await supabase
          .from('products')
          .select(PRODUCT_COLUMNS)
          .eq('slug', slug)
          .maybeSingle();
      }
      if (res.data) return mapRow(res.data as unknown as ProductRow);
    } catch {
      // Fallback below
    }
  }
  return MOCK_PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export function formatINR(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
}
