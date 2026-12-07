const HEX_RE = /^#?[0-9a-fA-F]{6}$/;

export function normalizeHex(hex: string): string {
  const clean = hex.trim().replace(/^#/, '').toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(clean)) return '#FFFFFF';
  return `#${clean}`;
}

/**
 * Generates a deterministic Design Code like `VECTR-TR01-8B1D1D`.
 */
export function encodeDesignCode(shortCode: string, hex: string): string {
  const safeCode = shortCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'KX01';
  const cleanHex = normalizeHex(hex).slice(1);
  return `VECTR-${safeCode}-${cleanHex}`;
}

/**
 * Parses a Design Code like `VECTR-TR01-8B1D1D` back into its hex color.
 */
export function decodeDesignCode(code: string | null | undefined): { shortCode: string; hex: string } | null {
  if (!code) return null;
  const parts = code.trim().toUpperCase().split('-');
  if (parts.length !== 3 || parts[0] !== 'KIX') return null;
  const [, shortCode, hexPart] = parts;
  if (!HEX_RE.test(hexPart)) return null;
  return { shortCode, hex: `#${hexPart}` };
}
