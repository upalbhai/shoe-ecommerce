import { getCached } from './cache';
import { getAdminSupabase } from './supabase';

export type BannerPlacement = 'hero' | 'mid_promo';
export type BannerTheme = 'dark' | 'crimson' | 'light';

export interface HomeBanner {
  id: string;
  slug: string;
  placement: BannerPlacement;
  theme: BannerTheme;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  promoCode: string | null;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string | null;
  secondaryCtaHref: string | null;
  imageUrl: string | null;
  sortOrder: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export const DEFAULT_HOME_BANNERS: HomeBanner[] = [
  {
    id: 'default-hero-1',
    slug: 'season-crimson-lab',
    placement: 'hero',
    theme: 'dark',
    eyebrow: 'SEASON 04 · 3D STUDIO DROP',
    title: 'CRAFTED IN 3D. ENGINEERED FOR INDIA.',
    subtitle:
      'Spin every silhouette in real-time 360°, lock a unique hex Design Code, and get Pan-India dispatch from our Mumbai studio.',
    badgeText: 'LIMITED STUDIO SERIES',
    promoCode: 'VECTR10',
    ctaLabel: 'Customize in 3D Studio',
    ctaHref: '/products/kix-trainer',
    secondaryCtaLabel: 'Explore All Drops',
    secondaryCtaHref: '/explore',
    imageUrl: '/images/kix-trainer.jpg',
    sortOrder: 1,
    active: true,
    startsAt: null,
    endsAt: null,
  },
  {
    id: 'default-hero-2',
    slug: 'monsoon-tempo-sale',
    placement: 'hero',
    theme: 'crimson',
    eyebrow: 'ARCHIVE RELEASE · UP TO 20% OFF',
    title: 'TRAINER & RUNNER MARKDOWNS LIVE.',
    subtitle:
      'Limited seasonal markdowns on VECTR Trainer 01 and Runner 01. Combine with free pan-India shipping above ₹4,999.',
    badgeText: 'SALE ACTIVE NOW',
    promoCode: 'FREESHIP',
    ctaLabel: 'Shop Sale Drops',
    ctaHref: '/explore?onSale=true',
    secondaryCtaLabel: 'Compare Silhouettes',
    secondaryCtaHref: '/compare',
    imageUrl: '/images/kix-trainer.jpg',
    sortOrder: 2,
    active: true,
    startsAt: null,
    endsAt: null,
  },
  {
    id: 'default-hero-3',
    slug: 'upcoming-drop-calendar',
    placement: 'hero',
    theme: 'light',
    eyebrow: 'DROP CALENDAR · EARLY ACCESS',
    title: 'NEXT STUDIO DROP LOCKED ON THE CLOCK.',
    subtitle:
      'Preview upcoming micro-batch colorways before public release and claim instant alerts for UK 6–11 sizes.',
    badgeText: 'VIP DROP ACCESS',
    promoCode: null,
    ctaLabel: 'View Drop Calendar',
    ctaHref: '/drops',
    secondaryCtaLabel: 'Team & Custom Orders',
    secondaryCtaHref: '/inquire',
    imageUrl: '/images/kix-trainer.jpg',
    sortOrder: 3,
    active: true,
    startsAt: null,
    endsAt: null,
  },
  {
    id: 'default-mid-1',
    slug: 'mid-team-bespoke',
    placement: 'mid_promo',
    theme: 'crimson',
    eyebrow: 'BESPOKE STUDIO ORDERS · TEAMS & CREWS',
    title: 'Need 10+ matching custom pairs with your club colorway?',
    subtitle:
      'Lock one unified Design Code across UK 6–11 sizes with dedicated Mumbai studio QC and bulk GST invoicing.',
    badgeText: 'CUSTOM TEAM RUNS',
    promoCode: null,
    ctaLabel: 'Request Custom Quote',
    ctaHref: '/inquire',
    secondaryCtaLabel: 'Open 3D Lab',
    secondaryCtaHref: '/products/kix-trainer',
    imageUrl: null,
    sortOrder: 1,
    active: true,
    startsAt: null,
    endsAt: null,
  },
];

interface BannerRow {
  id: string;
  slug: string;
  placement: string;
  theme: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  promo_code: string | null;
  cta_label: string;
  cta_href: string;
  secondary_cta_label: string | null;
  secondary_cta_href: string | null;
  image_url: string | null;
  sort_order: number | null;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

function mapBanner(row: BannerRow): HomeBanner {
  return {
    id: row.id,
    slug: row.slug,
    placement: row.placement === 'mid_promo' ? 'mid_promo' : 'hero',
    theme: row.theme === 'crimson' ? 'crimson' : row.theme === 'light' ? 'light' : 'dark',
    eyebrow: row.eyebrow,
    title: row.title,
    subtitle: row.subtitle,
    badgeText: row.badge_text,
    promoCode: row.promo_code,
    ctaLabel: row.cta_label || 'Shop Now',
    ctaHref: row.cta_href || '/explore',
    secondaryCtaLabel: row.secondary_cta_label,
    secondaryCtaHref: row.secondary_cta_href,
    imageUrl: row.image_url,
    sortOrder: Number(row.sort_order ?? 1),
    active: Boolean(row.active),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  };
}

function isWithinSchedule(b: HomeBanner, nowMs: number): boolean {
  if (!b.active) return false;
  if (b.startsAt && new Date(b.startsAt).getTime() > nowMs) return false;
  if (b.endsAt && new Date(b.endsAt).getTime() < nowMs) return false;
  return true;
}

export async function getActiveHomeBanners(): Promise<{
  heroBanners: HomeBanner[];
  midBanners: HomeBanner[];
}> {
  const all = await getCached('home-banners-active', 30_000, async () => {
    try {
      const admin = getAdminSupabase();
      const { data, error } = await admin
        .from('home_banners')
        .select(
          'id, slug, placement, theme, eyebrow, title, subtitle, badge_text, promo_code, cta_label, cta_href, secondary_cta_label, secondary_cta_href, image_url, sort_order, active, starts_at, ends_at',
        )
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error || !Array.isArray(data) || data.length === 0) {
        return DEFAULT_HOME_BANNERS;
      }
      return (data as BannerRow[]).map(mapBanner);
    } catch {
      return DEFAULT_HOME_BANNERS;
    }
  });

  const nowMs = Date.now();
  const visible = all.filter((b) => isWithinSchedule(b, nowMs));
  const heroBanners = visible.filter((b) => b.placement === 'hero');
  const midBanners = visible.filter((b) => b.placement === 'mid_promo');

  return {
    heroBanners: heroBanners.length > 0 ? heroBanners : DEFAULT_HOME_BANNERS.filter((b) => b.placement === 'hero'),
    midBanners: midBanners.length > 0 ? midBanners : DEFAULT_HOME_BANNERS.filter((b) => b.placement === 'mid_promo'),
  };
}
