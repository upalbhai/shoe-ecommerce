function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Converts plain-text / escaped-\n seed strings into clean HTML paragraphs & lists
 * while leaving rich HTML untouched.
 */
export function normalizeCmsContentToHtml(raw: string): string {
  const unescaped = raw.replace(/\\n/g, '\n').trim();
  if (!unescaped) return '<p></p>';
  if (/<(p|h[1-6]|ul|ol|li|div|section|blockquote|br)\b/i.test(unescaped)) {
    return unescaped;
  }

  const blocks = unescaped.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const allBullets =
        lines.length > 0 && lines.every((l) => l.startsWith('•') || l.startsWith('- '));
      if (allBullets) {
        const items = lines
          .map((l) => `<li>${escapeHtml(l.replace(/^[•\-]\s*/, ''))}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${lines.map(escapeHtml).join('<br />')}</p>`;
    })
    .join('');
}

/**
 * Strips dangerous tags, event attributes, and javascript: URIs before rendering CMS HTML.
 */
export function sanitizePolicyHtml(html: string): string {
  return normalizeCmsContentToHtml(html)
    .replace(/<(script|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}
