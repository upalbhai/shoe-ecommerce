import { getCached } from './cache';
import { getAppSecret } from './secrets';
import { getAdminSupabase } from './supabase';

export type AdminRole =
  | 'super_admin'
  | 'store_admin'
  | 'order_manager'
  | 'product_manager'
  | 'marketing_manager';

export type AdminSection =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'drops'
  | 'banners'
  | 'blogs'
  | 'reviews'
  | 'inquiries'
  | 'customers'
  | 'faqs'
  | 'cms'
  | 'rbac'
  | 'settings';

const ALL_SECTIONS: AdminSection[] = [
  'overview',
  'orders',
  'products',
  'categories',
  'coupons',
  'drops',
  'banners',
  'blogs',
  'reviews',
  'inquiries',
  'customers',
  'faqs',
  'cms',
  'rbac',
  'settings',
];

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  store_admin: 'Store Admin',
  order_manager: 'Order Manager',
  product_manager: 'Product Manager',
  marketing_manager: 'Marketing Manager',
};

export const ROLE_PERMISSIONS: Record<AdminRole, AdminSection[]> = {
  super_admin: ALL_SECTIONS,
  store_admin: ALL_SECTIONS.filter((s) => s !== 'settings'),
  order_manager: ['overview', 'orders', 'customers', 'inquiries', 'reviews'],
  product_manager: ['overview', 'products', 'categories', 'drops'],
  marketing_manager: ['overview', 'banners', 'blogs', 'coupons', 'drops', 'reviews', 'faqs', 'cms'],
};

export function canAccessSection(role: AdminRole, section: AdminSection): boolean {
  return ROLE_PERMISSIONS[role]?.includes(section) ?? false;
}

async function getAdminDirectory(): Promise<{
  envAdmins: Set<string>;
  staffMap: Map<string, AdminRole>;
}> {
  const envAdmins = new Set<string>();
  const staffMap = new Map<string, AdminRole>();

  try {
    const raw = await getCached('admin-emails', 60_000, () => getAppSecret('ADMIN_EMAILS'));
    for (const entry of raw.split(',')) {
      const clean = entry.trim().toLowerCase();
      if (clean) envAdmins.add(clean);
    }
  } catch {
    // Ignore missing ADMIN_EMAILS secret
  }

  try {
    const staffRows = await getCached('admin-staff-roles', 30_000, async () => {
      const admin = getAdminSupabase();
      const { data } = await admin
        .from('admin_users')
        .select('email, role, active')
        .eq('active', true);
      return Array.isArray(data) ? data : [];
    });
    for (const row of staffRows) {
      const email = String(row.email ?? '').trim().toLowerCase();
      const role = String(row.role ?? '') as AdminRole;
      if (email && role in ROLE_PERMISSIONS) {
        staffMap.set(email, role);
      }
    }
  } catch {
    // Migration 008 optional
  }

  return { envAdmins, staffMap };
}

export async function getAdminRole(email: string | null | undefined): Promise<AdminRole | null> {
  if (!email) return null;
  const clean = email.trim().toLowerCase();
  const { envAdmins, staffMap } = await getAdminDirectory();
  if (staffMap.has(clean)) return staffMap.get(clean) ?? null;
  if (envAdmins.has(clean)) return 'super_admin';
  return null;
}

export async function isAdminEmail(email: string | null | undefined): Promise<boolean> {
  return (await getAdminRole(email)) !== null;
}

export async function requireAdmin(
  user: App.Locals['user'],
  requiredSection?: AdminSection,
): Promise<{ ok: true; email: string; role: AdminRole } | { ok: false; status: number; error: string }> {
  if (!user) {
    return { ok: false, status: 401, error: 'Sign in required.' };
  }
  const role = await getAdminRole(user.email);
  if (!role) {
    return {
      ok: false,
      status: 403,
      error: 'Admin access denied. Add your email to ADMIN_EMAILS or Staff Roles (RBAC).',
    };
  }
  if (requiredSection && !canAccessSection(role, requiredSection)) {
    return {
      ok: false,
      status: 403,
      error: `Role "${ROLE_LABELS[role]}" does not have permission to access "${requiredSection}".`,
    };
  }
  return { ok: true, email: user.email ?? '', role };
}

export async function getAdminAlertCounts(): Promise<{
  pendingReturns: number;
  newInquiries: number;
}> {
  try {
    return await getCached('admin-alert-counts', 15_000, async () => {
      const admin = getAdminSupabase();
      const [retRes, inqRes] = await Promise.all([
        admin.from('orders').select('id', { count: 'exact', head: true }).eq('return_status', 'requested'),
        admin.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      ]);
      return {
        pendingReturns: retRes.count ?? 0,
        newInquiries: inqRes.count ?? 0,
      };
    });
  } catch {
    return { pendingReturns: 0, newInquiries: 0 };
  }
}
