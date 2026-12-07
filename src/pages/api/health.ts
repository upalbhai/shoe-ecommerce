import type { APIRoute } from 'astro';

export const GET: APIRoute = async () => {
  const uptime =
    (globalThis as { process?: { uptime?: () => number } }).process?.uptime?.() ?? 0;

  return new Response(
    JSON.stringify({
      ok: true,
      service: 'vectr',
      uptimeSeconds: Math.round(uptime),
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    },
  );
};
