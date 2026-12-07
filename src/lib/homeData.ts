import { getCached } from './cache';
import { getAdminSupabase } from './supabase';

export interface HomeDropSpotlight {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  productSlug: string;
  imageUrl: string;
  launchAt: string;
  status: string;
  vipEarlyAccess: boolean;
}

export interface HomeReviewCard {
  id: string;
  productSlug: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string;
  verifiedPurchase: boolean;
}

const FALLBACK_DROP: HomeDropSpotlight = {
  id: 'fallback-drop-1',
  slug: 'vectr-crimson-lab',
  title: 'VECTR CRIMSON LAB EDITION',
  subtitle: 'Numbered studio heel tab with bespoke crimson knit upper & high-rebound EVA midsole.',
  productSlug: 'kix-trainer',
  imageUrl: '/images/kix-trainer.jpg',
  launchAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
  status: 'upcoming',
  vipEarlyAccess: true,
};

const FALLBACK_REVIEWS: HomeReviewCard[] = [
  {
    id: 'rev-fallback-1',
    productSlug: 'kix-trainer',
    authorName: 'Aarav M. · Mumbai',
    rating: 5,
    title: 'Exact shade matched my 3D Design Code',
    body: 'Spun the pair in 3D, locked VECTR-TR01-8B1D1D, and the suede + mesh crimson finish arrived dead accurate.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-fallback-2',
    productSlug: 'kix-trainer-pro',
    authorName: 'Rhea K. · Bengaluru',
    rating: 5,
    title: 'All-day cushioning without breaking in',
    body: 'Featherweight around the ankle collar and solid grip on wet pavement. Looks unreal in person.',
    verifiedPurchase: true,
  },
  {
    id: 'rev-fallback-3',
    productSlug: 'kix-court',
    authorName: 'Kabir S. · New Delhi',
    rating: 5,
    title: 'Fast pan-India dispatch & GST invoice',
    body: 'Ordered UK 9 with express air shipping and got tracking within hours. Clean stitchwork everywhere.',
    verifiedPurchase: true,
  },
];

export async function getHomeExtras(): Promise<{
  nextDrop: HomeDropSpotlight;
  reviews: HomeReviewCard[];
}> {
  return getCached('home-extras', 30_000, async () => {
    let nextDrop = FALLBACK_DROP;
    let reviews = FALLBACK_REVIEWS;

    try {
      const admin = getAdminSupabase();
      const [dropRes, revRes] = await Promise.all([
        admin
          .from('drops')
          .select('id, slug, title, subtitle, product_slug, image_url, launch_at, status, vip_early_access')
          .neq('status', 'sold_out')
          .order('launch_at', { ascending: true })
          .limit(1)
          .maybeSingle(),
        admin
          .from('reviews')
          .select('id, product_slug, author_name, rating, title, body, verified_purchase')
          .eq('status', 'approved')
          .gte('rating', 4)
          .order('created_at', { ascending: false })
          .limit(3),
      ]);

      if (dropRes.data) {
        const d = dropRes.data;
        nextDrop = {
          id: String(d.id),
          slug: String(d.slug),
          title: String(d.title),
          subtitle: d.subtitle ? String(d.subtitle) : null,
          productSlug: String(d.product_slug || 'kix-trainer'),
          imageUrl: d.image_url ? String(d.image_url) : '/images/kix-trainer.jpg',
          launchAt: String(d.launch_at),
          status: String(d.status || 'upcoming'),
          vipEarlyAccess: Boolean(d.vip_early_access),
        };
      }

      if (Array.isArray(revRes.data) && revRes.data.length > 0) {
        reviews = revRes.data.map((r) => ({
          id: String(r.id),
          productSlug: String(r.product_slug),
          authorName: String(r.author_name),
          rating: Number(r.rating) || 5,
          title: r.title ? String(r.title) : null,
          body: String(r.body),
          verifiedPurchase: Boolean(r.verified_purchase),
        }));
      }
    } catch {
      // Fallback when optional tables not yet migrated
    }

    return { nextDrop, reviews };
  });
}
