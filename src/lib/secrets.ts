import { invalidateCache } from './cache';
import { getAdminSupabase } from './supabase';

/**
 * Reads a server-only credential from Supabase `app_secrets` (RLS-locked to service_role).
 */
export async function getAppSecret(key: string): Promise<string> {
  const supabase = getAdminSupabase();
  const { data, error } = await supabase
    .from('app_secrets')
    .select('value')
    .eq('key', key)
    .single();

  if (error || !data?.value) {
    throw new Error(`Missing app_secret "${key}": ${error?.message ?? 'not found'}`);
  }

  return data.value;
}

export async function setAppSecret(key: string, value: string): Promise<void> {
  const supabase = getAdminSupabase();
  const { error } = await supabase
    .from('app_secrets')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });

  if (error) {
    throw new Error(error.message);
  }
  if (key === 'ADMIN_EMAILS') invalidateCache('admin-emails');
}

export async function getSecretPreviews(
  keys: string[],
): Promise<{ key: string; configured: boolean; preview: string }[]> {
  const supabase = getAdminSupabase();
  const { data } = await supabase
    .from('app_secrets')
    .select('key, value')
    .in('key', keys);

  const map = new Map<string, string>((data ?? []).map((r) => [r.key as string, r.value as string]));

  return keys.map((key) => {
    const val = map.get(key);
    if (!val) return { key, configured: false, preview: 'Not set' };
    const preview =
      key === 'ADMIN_EMAILS'
        ? val
        : val.length > 8
          ? `${val.slice(0, 6)}••••${val.slice(-2)}`
          : '••••••';
    return { key, configured: true, preview };
  });
}
