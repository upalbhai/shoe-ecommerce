import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';

const LazyShoeCanvas = !import.meta.env.SSR ? lazy(() => import('./ShoeCanvas')) : null;

class ViewerErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface ShoeViewerProps {
  modelUrl: string;
  presets: { name: string; hex: string }[];
  productName: string;
  fallbackImage?: string;
  selectedHex?: string;
  onColorChange?: (hex: string) => void;
  showSwatches?: boolean;
}

export default function ShoeViewer({
  modelUrl,
  presets,
  productName,
  fallbackImage = '/images/kix-trainer.jpg',
  selectedHex,
  onColorChange,
  showSwatches = true,
}: ShoeViewerProps) {
  const [internalColor, setInternalColor] = useState(presets[0]?.hex ?? '#FFFFFF');
  const [mounted, setMounted] = useState(false);
  const [webglOk, setWebglOk] = useState(true);

  const activeColor = selectedHex ?? internalColor;
  const setColor = (hex: string) => {
    if (onColorChange) onColorChange(hex);
    else setInternalColor(hex);
  };

  useEffect(() => {
    setMounted(true);
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) setWebglOk(false);
    } catch {
      setWebglOk(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedHex) setInternalColor(presets[0]?.hex ?? '#FFFFFF');
  }, [modelUrl, presets, selectedHex]);

  const fallbackView = (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <img
        src={fallbackImage}
        alt={productName}
        className="h-56 w-56 rounded-lg object-cover"
      />
      <p className="text-xs text-[var(--color-muted)]">{productName} · Selected tint {activeColor}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="viewer-stage relative h-[380px] w-full overflow-hidden sm:h-[460px]">
        {!mounted || !LazyShoeCanvas ? (
          <div className="flex h-full items-center justify-center text-sm text-[var(--color-muted)]">
            Loading 3D studio...
          </div>
        ) : webglOk ? (
          <ViewerErrorBoundary fallback={fallbackView}>
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-[var(--color-muted)]">
                  Loading 3D model...
                </div>
              }
            >
              <LazyShoeCanvas
                modelUrl={modelUrl}
                tintHex={activeColor}
                productName={productName}
              />
            </Suspense>
          </ViewerErrorBoundary>
        ) : (
          fallbackView
        )}
      </div>

      {showSwatches && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink)]">
            Colorway:
          </span>
          {presets.map((preset) => {
            const active = activeColor.toUpperCase() === preset.hex.toUpperCase();
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => setColor(preset.hex)}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                    : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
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
      )}
    </div>
  );
}
