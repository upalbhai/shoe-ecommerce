/**
 * Extracts the backend error message from a failed `fetch` Response.
 * Falls back to `res.statusText` or the provided fallback string.
 */
export async function readApiError(res: Response, fallback = 'Request failed'): Promise<string> {
  try {
    const json = await res.clone().json();
    if (typeof json?.error === 'string' && json.error.trim()) return json.error.trim();
    if (typeof json?.message === 'string' && json.message.trim()) return json.message.trim();
  } catch {
    // Non-JSON response
  }
  return res.statusText || fallback;
}
