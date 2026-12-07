import { readApiError } from '../lib/apiError';
import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Copy, Maximize2, Ruler, ShieldCheck, ShoppingBag, Truck, X } from 'lucide-react';
import { convertUkSizeLabel, SNEAKER_SIZE_CHART, type SizeSystem } from '../lib/sizing';
import type { Product } from '../data/mock';
import { formatINR } from '../lib/catalog';
import { addToCart } from '../lib/cart';
import { decodeDesignCode, encodeDesignCode, normalizeHex } from '../lib/designCode';
import ShoeViewer from './ShoeViewer';
import WishlistButton from './WishlistButton';

interface ProductCustomizerProps {
  product: Product;
  initialCode?: string | null;
  isSignedIn: boolean;
}

export default function ProductCustomizer({
  product,
  initialCode,
  isSignedIn,
}: ProductCustomizerProps) {
  const initialHex = useMemo(() => {
    const decoded = decodeDesignCode(initialCode);
    if (decoded && decoded.shortCode === product.shortCode) {
      return decoded.hex;
    }
    return product.presets[0]?.hex ?? '#FFFFFF';
  }, [initialCode, product]);

  const firstInStockSize =
    product.sizes.find((s) => (product.sizeStock?.[s] ?? product.stockQuantity) > 0) ??
    product.sizes[0] ??
    'UK 8';

  const [selectedHex, setSelectedHex] = useState(initialHex);
  const [selectedSize, setSelectedSize] = useState(firstInStockSize);
  const [copied, setCopied] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'error'>('idle');
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>('UK');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const gallery = useMemo(
    () => Array.from(new Set([product.fallbackImage || '/images/kix-trainer.jpg', ...(product.galleryImages ?? [])])),
    [product.fallbackImage, product.galleryImages],
  );
  const [activeMedia, setActiveMedia] = useState<'3d' | string>('3d');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [alertEmail, setAlertEmail] = useState('');
  const [alertStatus, setAlertStatus] = useState<'idle' | 'busy' | 'done' | 'err'>('idle');

  const sizeQty = product.sizeStock?.[selectedSize] ?? product.stockQuantity;
  const canBuy = product.inStock && sizeQty > 0;

  const designCode = useMemo(
    () => encodeDesignCode(product.shortCode, selectedHex),
    [product.shortCode, selectedHex],
  );

  const colorName = useMemo(() => {
    const match = product.presets.find(
      (p) => normalizeHex(p.hex) === normalizeHex(selectedHex),
    );
    return match ? match.name : `Custom ${normalizeHex(selectedHex)}`;
  }, [product.presets, selectedHex]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('code', designCode);
    window.history.replaceState(window.history.state, '', url.toString());
  }, [designCode]);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleSaveDesign() {
    if (!isSignedIn) {
      window.location.href = `/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return;
    }

    setSaveState('saved');
    fetch('/api/designs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productSlug: product.slug,
        productName: product.name,
        designCode,
        colors: { tint: normalizeHex(selectedHex), name: colorName },
      }),
    })
      .then((res) => {
        if (!res.ok) setSaveState('error');
      })
      .catch(() => setSaveState('error'));
  }

  function handleAddToCart() {
    if (!canBuy) return;
    addToCart({
      productSlug: product.slug,
      productName: product.name,
      pricePaise: product.pricePaise,
      size: selectedSize,
      colorName,
      compareAtPricePaise: product.compareAtPricePaise ?? null,
      category: product.category,
      colorHex: normalizeHex(selectedHex),
      designCode,
    });
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-12">
      <div className="space-y-3 lg:sticky lg:top-24 lg:sticky lg:top-24 lg:col-span-7 lg:self-start">
        {activeMedia === '3d' ? (
          <ShoeViewer
            modelUrl={product.modelUrl}
            presets={product.presets}
            productName={product.name}
            fallbackImage={product.fallbackImage}
            selectedHex={selectedHex}
            onColorChange={(hex) => {
              setSelectedHex(hex);
              setSaveState('idle');
            }}
            showSwatches={false}
          />
        ) : (
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <img
              src={activeMedia}
              alt={product.name}
              onClick={() => setZoomOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover"
            />
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom image"
              className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] shadow"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Zoom
            </button>
          </div>
        )}

        {/* 3D + Gallery Thumbnails */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveMedia('3d')}
            className={`flex h-14 w-16 items-center justify-center rounded-lg border text-[11px] font-bold transition ${
              activeMedia === '3d'
                ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink-strong)]'
            }`}
          >
            360° 3D
          </button>
          {gallery.map((imgUrl, idx) => (
            <button
              key={imgUrl + idx}
              type="button"
              onClick={() => setActiveMedia(imgUrl)}
              className={`h-14 w-16 overflow-hidden rounded-lg border transition ${
                activeMedia === imgUrl
                  ? 'border-[var(--color-ink-strong)] ring-2 ring-[var(--color-ink-strong)]/20'
                  : 'border-[var(--color-border)] hover:border-[var(--color-ink-strong)]'
              }`}
            >
              <img src={imgUrl} alt={`${product.name} view ${idx + 1}`} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6 lg:col-span-5">
        <div className="border-b border-[var(--color-border)] pb-5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold uppercase tracking-widest text-[var(--color-primary)]">
                {product.category}
              </span>
              {product.badge && (
                <span className="rounded bg-[var(--color-ink-strong)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  {product.badge}
                </span>
              )}
            </div>
            <span className="font-mono text-[var(--color-muted)]">{product.sku}</span>
          </div>
          <h1 className="font-display mt-1 text-4xl font-black text-[var(--color-ink-strong)] sm:text-5xl">
            {product.name}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-ink)]">{product.subtitle}</p>
          <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-black text-[var(--color-ink-strong)]">
              {formatINR(product.pricePaise)}
            </span>
            {product.compareAtPricePaise && product.compareAtPricePaise > product.pricePaise && (
              <>
                <span className="text-sm text-[var(--color-muted)] line-through">
                  {formatINR(product.compareAtPricePaise)}
                </span>
                <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-bold text-[var(--color-primary)]">
                  {product.discountPercent ?? 0}% OFF
                </span>
              </>
            )}
            <span className="text-xs font-normal text-[var(--color-muted)]">
              incl. of all taxes
            </span>
          </div>
        </div>

        {/* Design Code */}
        <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted)]">
              Live Design Code
            </span>
            <span className="font-mono text-sm font-bold text-[var(--color-ink-strong)]">
              {designCode}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied Link' : 'Share Link'}
          </button>
        </div>

        {/* Colorway */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
              Colorway: {colorName}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--color-ink)]">
              <span>Custom Tint</span>
              <input
                type="color"
                value={normalizeHex(selectedHex)}
                onChange={(e) => {
                  setSelectedHex(e.target.value);
                  setSaveState('idle');
                }}
                aria-label="Pick custom sneaker tint"
                className="h-6 w-6 cursor-pointer rounded border border-[var(--color-border)] bg-transparent p-0"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {product.presets.map((preset) => {
              const active = normalizeHex(selectedHex) === normalizeHex(preset.hex);
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setSelectedHex(preset.hex);
                    setSaveState('idle');
                  }}
                  className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                      : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
                  }`}
                >
                  <span
                    className="inline-block h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.hex }}
                  />
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Size + Per-Size Stock */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                Size
              </span>
              <div className="inline-flex rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 text-[10px] font-bold">
                {(['UK', 'US', 'EU'] as const).map((sys) => (
                  <button
                    key={sys}
                    type="button"
                    onClick={() => setSizeSystem(sys)}
                    className={`rounded-full px-2 py-0.5 transition ${
                      sizeSystem === sys
                        ? 'bg-[var(--color-ink-strong)] text-white'
                        : 'text-[var(--color-muted)]'
                    }`}
                  >
                    {sys}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-primary)] hover:underline"
              >
                <Ruler className="h-3 w-3" />
                Size Guide
              </button>
            </div>
            <span
              className={`text-xs font-semibold ${
                sizeQty === 0
                  ? 'text-[var(--color-primary)]'
                  : sizeQty <= 3
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {sizeQty === 0
                ? `${selectedSize} sold out`
                : sizeQty <= 3
                  ? `Only ${sizeQty} left in ${selectedSize}`
                  : `${sizeQty} in stock (${selectedSize})`}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {product.sizes.map((size) => {
              const qty = product.sizeStock?.[size] ?? product.stockQuantity;
              const active = selectedSize === size;
              const disabled = qty <= 0;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedSize(size)}
                  className={`rounded-md border py-3 text-xs font-semibold transition ${
                    disabled
                      ? 'cursor-not-allowed border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-subtle)] line-through'
                      : active
                        ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                        : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]'
                  }`}
                >
                  {convertUkSizeLabel(size, sizeSystem)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 pt-2">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canBuy}
            className="btn-primary w-full py-4 text-sm disabled:opacity-50"
          >
            <ShoppingBag className="h-4 w-4" />
            {canBuy ? `Add to Bag — ${formatINR(product.pricePaise)}` : `${selectedSize} Out of Stock`}
          </button>

          {!canBuy && (
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-xs">
              {alertStatus === 'done' ? (
                <p className="font-semibold text-emerald-700">
                  We will email you when {selectedSize} is back in stock!
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-[var(--color-ink-strong)]">
                    Notify me when {selectedSize} restocks:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={alertStatus === 'busy'}
                      onClick={async () => {
                        setAlertStatus('busy');
                        try {
                          const res = await fetch('/api/stock-alerts', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ productSlug: product.slug, size: selectedSize, email: alertEmail }),
                          });
                          if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
                          setAlertStatus('done');
                        } catch {
                          setAlertStatus('err');
                        }
                      }}
                      className="rounded-md bg-[var(--color-ink-strong)] px-3 py-1.5 font-semibold text-white"
                    >
                      Notify Me
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSaveDesign}
              className="btn-outline w-full py-3.5 text-xs"
            >
              {saveState === 'saved' ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" />
                  Saved Build
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  {isSignedIn ? 'Save 3D Build' : 'Save Design'}
                </>
              )}
            </button>
            <WishlistButton
              productSlug={product.slug}
              productName={product.name}
              variant="pill"
              className="w-full"
            />
          </div>

          {saveState === 'error' && (
            <p className="text-center text-xs text-[var(--color-primary)]">
              Could not save design. Please check your connection.
            </p>
          )}
        </div>

        {/* Sneaker Specs */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-[11px]">
          <div>
            <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Material</span>
            <span className="font-semibold text-[var(--color-ink-strong)]">{product.material || 'Mesh & TPU'}</span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Weight</span>
            <span className="font-semibold text-[var(--color-ink-strong)]">{product.weightGrams || 310}g (UK 8)</span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Fit / Gender</span>
            <span className="font-semibold text-[var(--color-ink-strong)]">{product.gender || 'Unisex'}</span>
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-muted)]">
          <p className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[var(--color-ink-strong)]" />
            Custom pair built to your exact Design Code.
          </p>
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--color-ink-strong)]" />
            Secured by Razorpay server-verified checkout.
          </p>
          <p className="pt-1">
            Need bulk sizing or custom support?{" "}
            <a
              href={`/inquire?product=${encodeURIComponent(product.slug)}&code=${encodeURIComponent(designCode)}`}
              className="link-underline font-semibold text-[var(--color-ink-strong)]"
            >
              Send an inquiry
            </a>
          </p>
        </div>
      </div>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                Sneaker Size Chart
              </h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Close size chart"
                className="rounded-full p-1 hover:bg-[var(--color-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              True-to-size Indian/UK fit. Measure heel-to-toe in cm if between sizes.
            </p>
            <table className="mt-4 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-muted)]">
                  <th className="py-2">UK / India</th>
                  <th className="py-2">US</th>
                  <th className="py-2">EU</th>
                  <th className="py-2">Foot Length</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] font-mono">
                {SNEAKER_SIZE_CHART.map((row) => (
                  <tr key={row.uk}>
                    <td className="py-2 font-bold">{row.uk}</td>
                    <td className="py-2">{row.us}</td>
                    <td className="py-2">{row.eu}</td>
                    <td className="py-2">{row.cm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fullscreen Image Zoom Modal */}
      {zoomOpen && activeMedia !== '3d' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute top-5 right-5 rounded-full bg-white p-2 text-[var(--color-ink-strong)]"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeMedia}
            alt={product.name}
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
