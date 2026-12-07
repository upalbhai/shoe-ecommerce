import type { APIRoute } from 'astro';
import {
  isValidIndianPhone,
  isValidIndianPincode,
  normalizeIndianPhone,
} from '../../lib/orders';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import { getAdminSupabase } from '../../lib/supabase';

const ADDRESS_COLS =
  'id, label, full_name, phone, line1, line2, city, state, pincode, is_default, created_at';

export const GET: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'addresses-get', limit: 60, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  const admin = getAdminSupabase();
  const { data, error } = await admin
    .from('addresses')
    .select(ADDRESS_COLS)
    .eq('user_id', locals.user.id)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    return new Response(JSON.stringify({ error: error.message, addresses: [] }), {
      status: error.message.includes('addresses') ? 503 : 500,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  return new Response(JSON.stringify({ addresses: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...rl.headers },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'addresses-write', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  }

  try {
    const body = await request.json();
    const label = String(body?.label ?? 'Home').trim().slice(0, 24) || 'Home';
    const fullName = String(body?.full_name ?? body?.fullName ?? '').trim();
    const rawPhone = String(body?.phone ?? '').trim();
    const line1 = String(body?.line1 ?? '').trim();
    const line2 = String(body?.line2 ?? '').trim() || null;
    const city = String(body?.city ?? '').trim();
    const state = String(body?.state ?? '').trim();
    const pincode = String(body?.pincode ?? '').trim();
    const isDefault = Boolean(body?.is_default ?? body?.isDefault);

    if (!fullName || !line1 || !city || !state) {
      return new Response(
        JSON.stringify({ error: 'Full name, address line, city, and state are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...rl.headers } },
      );
    }
    if (!isValidIndianPhone(rawPhone)) {
      return new Response(JSON.stringify({ error: 'Enter a valid 10-digit Indian phone number.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }
    if (!isValidIndianPincode(pincode)) {
      return new Response(JSON.stringify({ error: 'Enter a valid 6-digit Indian PIN code.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    const admin = getAdminSupabase();
    if (isDefault) {
      await admin
        .from('addresses')
        .update({ is_default: false })
        .eq('user_id', locals.user.id);
    }

    const { count } = await admin
      .from('addresses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', locals.user.id);

    const shouldBeDefault = isDefault || (count ?? 0) === 0;

    const { data, error } = await admin
      .from('addresses')
      .insert({
        user_id: locals.user.id,
        label,
        full_name: fullName,
        phone: normalizeIndianPhone(rawPhone),
        line1,
        line2,
        city,
        state,
        pincode,
        is_default: shouldBeDefault,
      })
      .select(ADDRESS_COLS)
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...rl.headers },
      });
    }

    return new Response(JSON.stringify({ address: data }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Could not save address' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'addresses-write', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), { status: 401 });
  }

  try {
    const body = await request.json();
    const id = String(body?.id ?? '').trim();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Address id required' }), { status: 400 });
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.label === 'string' && body.label.trim()) patch.label = body.label.trim();
    if (typeof body.full_name === 'string' && body.full_name.trim()) {
      patch.full_name = body.full_name.trim();
    }
    if (typeof body.phone === 'string') {
      if (!isValidIndianPhone(body.phone)) {
        return new Response(JSON.stringify({ error: 'Enter a valid 10-digit Indian phone number.' }), {
          status: 400,
        });
      }
      patch.phone = normalizeIndianPhone(body.phone);
    }
    if (typeof body.line1 === 'string' && body.line1.trim()) patch.line1 = body.line1.trim();
    if ('line2' in body) patch.line2 = typeof body.line2 === 'string' ? body.line2.trim() || null : null;
    if (typeof body.city === 'string' && body.city.trim()) patch.city = body.city.trim();
    if (typeof body.state === 'string' && body.state.trim()) patch.state = body.state.trim();
    if (typeof body.pincode === 'string') {
      if (!isValidIndianPincode(body.pincode)) {
        return new Response(JSON.stringify({ error: 'Enter a valid 6-digit Indian PIN code.' }), {
          status: 400,
        });
      }
      patch.pincode = body.pincode.trim();
    }

    const admin = getAdminSupabase();
    if (body.is_default === true) {
      await admin
        .from('addresses')
        .update({ is_default: false })
        .eq('user_id', locals.user.id);
      patch.is_default = true;
    }

    const { data, error } = await admin
      .from('addresses')
      .update(patch)
      .eq('id', id)
      .eq('user_id', locals.user.id)
      .select(ADDRESS_COLS)
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    return new Response(JSON.stringify({ address: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...rl.headers },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Update failed' }),
      { status: 500 },
    );
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'addresses-write', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'Sign in required' }), { status: 401 });
  }

  try {
    const { id } = await request.json();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Address id required' }), { status: 400 });
    }

    const admin = getAdminSupabase();
    const { error } = await admin
      .from('addresses')
      .delete()
      .eq('id', String(id))
      .eq('user_id', locals.user.id);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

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
