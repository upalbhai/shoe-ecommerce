import { getCached } from './cache';
import { sanitizePolicyHtml } from './cmsHtml';
import { getAdminSupabase } from './supabase';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  status: 'draft' | 'published' | 'archived';
  publishedAt: string | null;
  authorName: string;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  readingTime: number;
}

export function computeReadingTime(html: string): number {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = text ? text.split(' ').length : 0;
  return Math.max(1, Math.ceil(words / 180));
}

const FALLBACK_BLOGS: BlogPost[] = [
  {
    id: 'blog-fallback-1',
    title: 'How Deterministic 3D Design Codes Work in VECTR Studio',
    slug: 'how-3d-design-codes-work',
    excerpt: 'Inside our real-time WebGL sneaker customizer and how every hex tint locks into a shareable build ID.',
    content: sanitizePolicyHtml(
      '<p>Every custom sneaker built in <strong>VECTR 3D Lab</strong> generates a deterministic Design Code such as <code>VECTR-TR01-8B1D1D</code>.</p>',
    ),
    coverImage: '/images/kix-trainer.jpg',
    status: 'published',
    publishedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    authorName: 'VECTR Engineering',
    tags: ['3D Studio', 'Design Codes'],
    seoTitle: null,
    seoDescription: null,
    focusKeyword: '3D sneaker customizer',
    readingTime: 3,
  },
  {
    id: 'blog-fallback-2',
    title: 'UK vs US vs EU Sneaker Sizing Guide for Indian Feet',
    slug: 'uk-us-eu-sneaker-sizing-guide',
    excerpt: 'A practical fit breakdown across VECTR Trainer, Runner, and Court silhouettes.',
    content: sanitizePolicyHtml(
      '<p>All VECTR silhouettes are lasted to standard <strong>UK 6–11</strong> sizing with breathable knit uppers.</p>',
    ),
    coverImage: '/images/kix-trainer.jpg',
    status: 'published',
    publishedAt: new Date(Date.now() - 86_400_000).toISOString(),
    authorName: 'VECTR Fit Lab',
    tags: ['Sizing', 'Fit Guide'],
    seoTitle: null,
    seoDescription: null,
    focusKeyword: 'sneaker sizing guide India',
    readingTime: 4,
  },
  {
    id: 'blog-fallback-3',
    title: 'Care & Cleaning: Keeping Crimson Suede & Knit Mesh Fresh',
    slug: 'care-cleaning-suede-knit-mesh',
    excerpt: 'Simple 5-minute maintenance steps to protect suede overlays and white EVA midsoles.',
    content: sanitizePolicyHtml(
      '<p>Engineered mesh and suede panels look sharpest when cleaned dry first with a soft-bristle brush.</p>',
    ),
    coverImage: '/images/kix-trainer.jpg',
    status: 'published',
    publishedAt: new Date(Date.now() - 43_200_000).toISOString(),
    authorName: 'VECTR Studio',
    tags: ['Care', 'Materials'],
    seoTitle: null,
    seoDescription: null,
    focusKeyword: 'clean suede sneakers',
    readingTime: 3,
  },
  {
    id: 'blog-fallback-4',
    title: 'Building a Monsoon-Proof Sneaker Rotation in India',
    slug: 'monsoon-proof-sneaker-rotation',
    excerpt: 'Which silhouettes, outsoles, and dark-base colorways survive heavy rain and wet asphalt.',
    content: sanitizePolicyHtml(
      '<p>Pairing darker obsidian or charcoal overlays with high-traction rubber lugs keeps your daily rotation sharp.</p>',
    ),
    coverImage: '/images/kix-trainer.jpg',
    status: 'published',
    publishedAt: new Date(Date.now() - 21_600_000).toISOString(),
    authorName: 'VECTR Studio',
    tags: ['Monsoon', 'Rotation'],
    seoTitle: null,
    seoDescription: null,
    focusKeyword: 'monsoon sneakers India',
    readingTime: 3,
  },
];

interface BlogRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  status: string;
  published_at: string | null;
  author_name: string | null;
  tags: string[] | null;
  seo_title: string | null;
  seo_description: string | null;
  focus_keyword: string | null;
  reading_time: number | null;
}

function mapBlog(row: BlogRow): BlogPost {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content: sanitizePolicyHtml(row.content || ''),
    coverImage: row.cover_image,
    status: row.status === 'published' ? 'published' : row.status === 'archived' ? 'archived' : 'draft',
    publishedAt: row.published_at,
    authorName: row.author_name || 'VECTR Studio',
    tags: Array.isArray(row.tags) ? row.tags : [],
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    focusKeyword: row.focus_keyword,
    readingTime: Number(row.reading_time) || 3,
  };
}

export async function getPublishedBlogs(tag?: string): Promise<BlogPost[]> {
  const list = await getCached('blogs-published', 30_000, async () => {
    try {
      const admin = getAdminSupabase();
      const { data, error } = await admin
        .from('blogs')
        .select(
          'id, title, slug, excerpt, content, cover_image, status, published_at, author_name, tags, seo_title, seo_description, focus_keyword, reading_time',
        )
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(50);

      if (error || !Array.isArray(data) || data.length === 0) {
        return FALLBACK_BLOGS;
      }
      return (data as BlogRow[]).map(mapBlog);
    } catch {
      return FALLBACK_BLOGS;
    }
  });

  if (!tag) return list;
  const clean = tag.trim().toLowerCase();
  return list.filter((b) => b.tags.some((t) => t.toLowerCase() === clean));
}

export async function getBlogBySlug(slug: string): Promise<BlogPost | null> {
  const all = await getPublishedBlogs();
  return all.find((b) => b.slug === slug) ?? null;
}
