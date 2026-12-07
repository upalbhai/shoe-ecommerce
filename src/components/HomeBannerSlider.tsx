import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, Sparkles } from 'lucide-react';
import type { HomeBanner } from '../lib/banners';

interface HomeBannerSliderProps {
  banners: HomeBanner[];
}

export default function HomeBannerSlider({ banners }: HomeBannerSliderProps) {
  const slides = banners.length > 0 ? banners : [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = setInterval(() => {
      setIndex((curr) => (curr + 1) % slides.length);
    }, 6000);
    return () => clearInterval(id);
  }, [slides.length, paused]);

  if (slides.length === 0) return null;
  const active = slides[index % slides.length];

  const themeClasses =
    active.theme === 'crimson'
      ? {
        wrap: 'bg-gradient-to-br from-[#6d1414] via-[#8B1D1D] to-[#2c0909] text-white border-[#8B1D1D]/40',
        eyebrow: 'text-[#ffd4d4]',
        sub: 'text-red-100/90',
        badge: 'bg-white/15 text-white border-white/25',
        secondaryBtn: 'border-white/30 text-white hover:border-white hover:bg-white/10',
        primaryBtn: 'bg-white text-[var(--color-ink-strong)] hover:bg-neutral-100',
        promoPill: 'border-white/30 bg-black/25 text-white hover:bg-black/40',
        dotActive: 'w-7 bg-white',
        dotIdle: 'w-2 bg-white/35 hover:bg-white/60',
        navBtn: 'border-white/25 bg-black/25 text-white hover:bg-black/45',
      }
      : active.theme === 'light'
        ? {
          wrap: 'bg-gradient-to-br from-[#f8f8f8] via-[#f2f2f2] to-[#e9e9e9] text-[var(--color-ink-strong)] border-[var(--color-border)]',
          eyebrow: 'text-[var(--color-primary)]',
          sub: 'text-[var(--color-ink)]',
          badge: 'bg-[var(--color-ink-strong)] text-white border-transparent',
          secondaryBtn: 'border-[var(--color-border)] text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)] bg-white',
          primaryBtn: 'bg-[var(--color-primary)] text-white hover:opacity-90',
          promoPill: 'border-[var(--color-border)] bg-white text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]',
          dotActive: 'w-7 bg-[var(--color-primary)]',
          dotIdle: 'w-2 bg-black/20 hover:bg-black/40',
          navBtn: 'border-[var(--color-border)] bg-white/90 text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]',
        }
        : {
          wrap: 'bg-gradient-to-br from-[#0e0e0e] via-[#171717] to-[#241313] text-white border-neutral-800',
          eyebrow: 'text-[#e58989]',
          sub: 'text-neutral-300',
          badge: 'bg-[var(--color-primary)] text-white border-transparent',
          secondaryBtn: 'border-white/25 text-white hover:border-white hover:bg-white/5',
          primaryBtn: 'bg-[var(--color-primary)] text-white hover:opacity-90',
          promoPill: 'border-white/20 bg-white/10 text-white hover:bg-white/15',
          dotActive: 'w-7 bg-white',
          dotIdle: 'w-2 bg-white/30 hover:bg-white/60',
          navBtn: 'border-white/20 bg-white/10 text-white hover:bg-white/20',
        };

  function handleCopyPromo(code: string) {
    navigator.clipboard?.writeText(code).catch(() => { });
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured Storefront Campaigns"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative overflow-hidden rounded-3xl border shadow-sm transition-colors duration-500 ${themeClasses.wrap}`}
    >
      {/* Subtle Studio Grid Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div key={active.id} className="vectr-fade-in relative grid items-center gap-8 px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-12 lg:px-14 lg:py-14">
        <div className="space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2.5">
            {active.badgeText && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${themeClasses.badge}`}
              >
                {active.badgeText}
              </span>
            )}
            {active.eyebrow && (
              <span className={`text-[11px] font-bold uppercase tracking-widest ${themeClasses.eyebrow}`}>
                {active.eyebrow}
              </span>
            )}
          </div>

          <h2 className="font-display text-4xl font-black leading-[0.94] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            {active.title}
          </h2>

          {active.subtitle && (
            <p className={`max-w-xl text-sm leading-relaxed sm:text-base ${themeClasses.sub}`}>
              {active.subtitle}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={active.ctaHref}
              className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-sm transition active:scale-[0.98] ${themeClasses.primaryBtn}`}
            >
              {active.ctaLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>

            {active.secondaryCtaLabel && active.secondaryCtaHref && (
              <a
                href={active.secondaryCtaHref}
                className={`inline-flex items-center justify-center rounded-full border px-6 py-3 text-xs font-semibold transition ${themeClasses.secondaryBtn}`}
              >
                {active.secondaryCtaLabel}
              </a>
            )}

            {active.promoCode && (
              <button
                type="button"
                onClick={() => handleCopyPromo(active.promoCode!)}
                className={`inline-flex items-center gap-1.5 rounded-full border border-dashed px-4 py-2.5 font-mono text-xs font-bold transition ${themeClasses.promoPill}`}
                title="Click to copy promo code"
              >
                {copiedCode === active.promoCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied {active.promoCode}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 opacity-80" />
                    Code: {active.promoCode}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative mx-auto aspect-[16/10] max-w-md overflow-hidden rounded-2xl border border-white/15 bg-black/15 shadow-2xl lg:aspect-[4/3]">
            <img
              src={active.imageUrl || '/images/kix-trainer.jpg'}
              alt={active.title}
              className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 py-3 text-white">
              <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-neutral-200">
                VECTR · MUMBAI STUDIO
              </span>
              <span className="rounded bg-white/20 px-2 py-0.5 font-mono text-[10px] font-bold backdrop-blur-xs">
                {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="relative flex items-center justify-between border-t border-current/10 px-6 py-3 sm:px-10 lg:px-14">
          <div className="flex items-center gap-2" role="tablist" aria-label="Campaign slides">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Slide ${i + 1}: ${s.title}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all duration-300 ${i === index ? themeClasses.dotActive : themeClasses.dotIdle
                  }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIndex((curr) => (curr - 1 + slides.length) % slides.length)}
              aria-label="Previous campaign slide"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${themeClasses.navBtn}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((curr) => (curr + 1) % slides.length)}
              aria-label="Next campaign slide"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${themeClasses.navBtn}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
