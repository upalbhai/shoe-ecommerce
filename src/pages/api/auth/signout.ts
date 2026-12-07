import type { APIRoute } from 'astro';
import { getServerSupabase } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const supabase = getServerSupabase(request, cookies);
  await supabase.auth.signOut();
  return redirect('/');
};
