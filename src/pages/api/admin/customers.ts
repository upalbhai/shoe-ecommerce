import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

export const GET: APIRoute = async ({ request, url, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-customers', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'customers');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const q = url.searchParams.get('q')?.trim().toLowerCase() ?? '';
  const admin = getAdminSupabase();

  const { data: orders, error } = await admin
    .from('orders')
    .select('customer_email, status, amount_paise, created_at')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) return new Response(JSON.stringify({ items: [], error: error.message }), { status: 500 });

  const byEmail = new Map<
    string,
    { email: string; ordersCount: number; totalSpentPaise: number; lastOrderAt: string }
  >();

  for (const o of orders ?? []) {
    const email = String(o.customer_email || 'guest@vectr.in').toLowerCase();
    if (q && !email.includes(q)) continue;
    const prev = byEmail.get(email);
    const paid = ['paid', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'].includes(
      String(o.status),
    );
    const addPaise = paid ? Number(o.amount_paise) || 0 : 0;
    if (!prev) {
      byEmail.set(email, {
        email,
        ordersCount: 1,
        totalSpentPaise: addPaise,
        lastOrderAt: String(o.created_at),
      });
    } else {
      prev.ordersCount += 1;
      prev.totalSpentPaise += addPaise;
    }
  }

  const items = Array.from(byEmail.values()).sort((a, b) => b.totalSpentPaise - a.totalSpentPaise);
  return new Response(JSON.stringify({ items, total: items.length }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};
