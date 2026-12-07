import type { APIRoute } from 'astro';
import { getServerSupabase } from '../../../lib/supabase';

export const GET: APIRoute = async ({ request, cookies, url, redirect }) => {
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') || '/account';

  if (code) {
    const supabase = getServerSupabase(request, cookies);
    await supabase.auth.exchangeCodeForSession(code);
  }

  return redirect(next);
};
