import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { invalidateCache } from '../../../lib/cache';
import { recordAdminAudit } from '../../../lib/audit';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const VALID_ROLES = new Set([
  'super_admin',
  'store_admin',
  'order_manager',
  'product_manager',
  'marketing_manager',
]);

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-staff', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'rbac');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('admin_users')
    .select('id, email, role, active, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return new Response(JSON.stringify({ items: [], error: error.message }), {
      status: error.message.includes('admin_users') ? 503 : 500,
    });
  }

  return new Response(JSON.stringify({ items: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-staff', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'rbac');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const body = await request.json();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const role = String(body?.role ?? 'store_admin').trim();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || !VALID_ROLES.has(role)) {
      return new Response(JSON.stringify({ error: 'Valid staff email and role required.' }), {
        status: 400,
      });
    }

    const admin = getAdminSupabase();

    // Check if staff row already exists
    const { data: existingStaff } = await admin
      .from('admin_users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (!existingStaff && (!password || password.length < 6)) {
      return new Response(
        JSON.stringify({ error: 'Password (minimum 6 characters) is required for new staff accounts.' }),
        { status: 400 },
      );
    }

    if (password) {
      if (password.length < 6) {
        return new Response(
          JSON.stringify({ error: 'Password must be at least 6 characters.' }),
          { status: 400 },
        );
      }
      const { error: authErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { role },
      });
      if (authErr && !authErr.message.toLowerCase().includes('already')) {
        return new Response(JSON.stringify({ error: authErr.message }), { status: 400 });
      }
    }

    const { data, error } = await admin
      .from('admin_users')
      .upsert({ email, role, active: true }, { onConflict: 'email' })
      .select('id, email, role, active, created_at')
      .single();

    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    invalidateCache('admin-staff-roles');

    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'staff.upsert',
      entityType: 'admin_users',
      entityId: data.id,
      details: { email, role },
    });

    return new Response(JSON.stringify({ staff: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save staff' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-staff', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user, 'rbac');
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status });

  try {
    const { id } = await request.json();
    if (!id) return new Response(JSON.stringify({ error: 'Staff id required' }), { status: 400 });

    const admin = getAdminSupabase();
    const { error } = await admin.from('admin_users').delete().eq('id', String(id));
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    invalidateCache('admin-staff-roles');

    await recordAdminAudit({
      actorEmail: guard.email,
      action: 'staff.delete',
      entityType: 'admin_users',
      entityId: String(id),
    });

    invalidateCache('admin-staff-roles');
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Delete failed' }),
      { status: 500 },
    );
  }
};
