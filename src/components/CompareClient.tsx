import { useState } from 'react';
import type { Product } from '../data/mock';
import { formatINR } from '../lib/catalog';
import AsyncSelect from './ui/AsyncSelect';

interface CompareClientProps {
  initialProducts: Product[];
}

export default function CompareClient({ initialProducts }: CompareClientProps) {
  const [selected, setSelected] = useState<Product[]>(initialProducts.slice(0, 3));

  async function loadProducts({ page, limit, search }: { page: number; limit: number; search?: string }) {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      q: search ?? '',
    });
    const res = await fetch(`/api/products?${qs.toString()}`);
    return res.json();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
          Add Sneaker to Compare (max 3):
        </span>
        <div className="w-64">
          <AsyncSelect
            placeholder="Search sneakers..."
            pageSize={15}
            loadOptions={loadProducts}
            onChange={(opt) => {
              if (!opt || Array.isArray(opt)) return;
              const prod = opt as unknown as Product;
              if (selected.some((s) => s.slug === prod.slug)) return;
              setSelected((prev) => [...prev.slice(-2), prod]);
            }}
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
              <th className="w-40 p-4 font-bold uppercase text-[var(--color-muted)]">Attribute</th>
              {selected.map((p) => (
                <th key={p.slug} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <a href={`/products/${p.slug}`} className="font-display text-lg font-black text-[var(--color-ink-strong)] hover:text-[var(--color-primary)]">
                      {p.name}
                    </a>
                    {selected.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelected((prev) => prev.filter((x) => x.slug !== p.slug))}
                        className="text-[11px] text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Preview</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4">
                  <img
                    src={p.fallbackImage || '/images/kix-trainer.jpg'}
                    alt={p.name}
                    className="h-28 w-28 rounded-lg bg-[var(--color-surface)] object-cover"
                  />
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Price</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4 font-bold text-[var(--color-ink-strong)]">
                  {formatINR(p.pricePaise)}
                  {p.discountPercent ? ` (-${p.discountPercent}%)` : ''}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Category</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4">{p.category}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Material</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4">{p.material || 'Engineered Mesh & TPU'}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Weight (UK 8)</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4">{p.weightGrams || 310}g</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Fit / Gender</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4">{p.gender || 'Unisex'}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--color-muted)]">Available Sizes</td>
              {selected.map((p) => (
                <td key={p.slug} className="p-4 font-mono">
                  {p.sizes.filter((s) => (p.sizeStock?.[s] ?? 1) > 0).join(', ') || 'Out of Stock'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
