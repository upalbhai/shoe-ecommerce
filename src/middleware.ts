import { defineMiddleware } from 'astro:middleware';
import { getServerSupabase } from './lib/supabase';

const SKIP_PREFIXES = ['/api/products', '/api/categories', '/api/webhooks/'];

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = null;

  const pathname = context.url.pathname;
  if (SKIP_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
  }

  const cookieHeader = context.request.headers.get('Cookie') ?? '';
  if (!cookieHeader.includes('sb-')) {
    const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
  }

  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey && !String(url).includes('your-project')) {
    try {
      const supabase = getServerSupabase(context.request, context.cookies);
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        context.locals.user = {
          id: data.user.id,
          email: data.user.email ?? null,
        };
      }
    } catch {
      context.locals.user = null;
    }
  }

  const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
});
