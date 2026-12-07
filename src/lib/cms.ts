import { sanitizePolicyHtml } from './cmsHtml';
import { getAdminSupabase } from './supabase';

export interface CmsPageContent {
  slug: string;
  title: string;
  body: string;
}

export async function getCmsPage(slug: string, fallback: CmsPageContent): Promise<CmsPageContent> {
  try {
    const admin = getAdminSupabase();
    const { data } = await admin
      .from('cms_pages')
      .select('slug, title, body')
      .eq('slug', slug)
      .maybeSingle();
    if (data && data.title && data.body) {
      return {
        slug: String(data.slug),
        title: String(data.title),
        body: sanitizePolicyHtml(String(data.body)),
      };
    }
  } catch {
    // Fallback when migration 010 pending
  }
  return {
    ...fallback,
    body: sanitizePolicyHtml(fallback.body),
  };
}
