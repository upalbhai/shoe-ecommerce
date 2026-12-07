import { getAdminSupabase } from './supabase';

export type SizeStockMap = Record<string, number>;

export function computeTotalStock(sizeStock: SizeStockMap | null | undefined): number {
  if (!sizeStock || typeof sizeStock !== 'object') return 0;
  return Object.values(sizeStock).reduce((sum, n) => sum + Math.max(0, Math.floor(Number(n) || 0)), 0);
}

export function normalizeSizeStock(
  sizes: string[],
  raw?: Record<string, unknown> | null,
): SizeStockMap {
  const out: SizeStockMap = {};
  for (const size of sizes) {
    const val = raw && typeof raw[size] !== 'undefined' ? Number(raw[size]) : 6;
    out[size] = Math.max(0, Math.floor(Number.isFinite(val) ? val : 6));
  }
  return out;
}

export interface OrderStockLine {
  productSlug: string;
  size: string;
  quantity: number;
}

async function adjustOrderStock(items: OrderStockLine[], direction: -1 | 1): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) return;

  const admin = getAdminSupabase();
  const slugs = Array.from(new Set(items.map((i) => i.productSlug).filter(Boolean)));
  if (slugs.length === 0) return;

  const { data: rows } = await admin
    .from('products')
    .select('id, slug, size_stock, stock_quantity')
    .in('slug', slugs);

  if (!rows) return;

  const bySlug = new Map(rows.map((r) => [String(r.slug), r]));

  for (const item of items) {
    const row = bySlug.get(item.productSlug);
    if (!row) continue;

    const sizeStock: SizeStockMap = {
      ...((row.size_stock as SizeStockMap) ?? {}),
    };
    const delta = direction * Math.max(1, Math.floor(Number(item.quantity) || 1));

    if (typeof sizeStock[item.size] === 'number' || direction > 0) {
      sizeStock[item.size] = Math.max(0, (Number(sizeStock[item.size]) || 0) + delta);
    }

    const total =
      Object.keys(sizeStock).length > 0
        ? computeTotalStock(sizeStock)
        : Math.max(0, Number(row.stock_quantity || 0) + delta);

    row.size_stock = sizeStock;
    row.stock_quantity = total;

    await admin
      .from('products')
      .update({
        size_stock: sizeStock,
        stock_quantity: total,
        in_stock: total > 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);
  }
}

/**
 * Decrements per-size and total stock in Supabase `products` after payment or COD placement.
 */
export async function decrementOrderStock(items: OrderStockLine[]): Promise<void> {
  await adjustOrderStock(items, -1);
}

/**
 * Restores per-size and total stock in Supabase `products` when an order is cancelled or returned.
 */
export async function restoreOrderStock(items: OrderStockLine[]): Promise<void> {
  await adjustOrderStock(items, 1);
}
