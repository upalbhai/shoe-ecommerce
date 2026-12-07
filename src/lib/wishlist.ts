import { useEffect, useState } from 'react';

const STORAGE_KEY = 'vectr_wishlist_v1';
const CHANGE_EVENT = 'vectr:wishlist-change';

export function readLocalWishlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
    );
  } catch {
    return [];
  }
}

export function writeLocalWishlist(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  const clean = Array.from(
    new Set(slugs.filter((v) => typeof v === 'string' && v.trim().length > 0)),
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function isSlugWishlisted(slug: string): boolean {
  return readLocalWishlist().includes(slug);
}

/**
 * Merges guest localStorage wishlist slugs with Supabase for authenticated members.
 */
export async function syncWishlistWithServer(): Promise<string[]> {
  if (typeof window === 'undefined') return [];
  const localSlugs = readLocalWishlist();
  try {
    const res =
      localSlugs.length > 0
        ? await fetch('/api/wishlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mergeSlugs: localSlugs }),
          })
        : await fetch('/api/wishlist');

    if (!res.ok) return localSlugs;
    const data = await res.json();
    if (Array.isArray(data.slugs)) {
      writeLocalWishlist(data.slugs);
      return data.slugs;
    }
  } catch {
    // Keep local list on transient failure
  }
  return localSlugs;
}

export async function toggleWishlistSlug(slug: string): Promise<boolean> {
  if (!slug || typeof window === 'undefined') return false;
  const current = readLocalWishlist();
  const exists = current.includes(slug);
  const next = exists ? current.filter((s) => s !== slug) : [slug, ...current];
  writeLocalWishlist(next);

  // Persist to Supabase silently when user is signed in (401 is ignored cleanly for guests).
  try {
    const res = await fetch('/api/wishlist', {
      method: exists ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productSlug: slug }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.slugs)) {
        writeLocalWishlist(data.slugs);
      }
    }
  } catch {
    // Optimistic local state already saved
  }

  return !exists;
}

export function useWishlist() {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setSlugs(readLocalWishlist());
    sync();
    setHydrated(true);
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return {
    slugs,
    count: slugs.length,
    hydrated,
    has: (slug: string) => slugs.includes(slug),
  };
}
