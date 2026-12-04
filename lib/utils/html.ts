/**
 * Escape special HTML characters to prevent HTML injection in Resend email templates
 * and Telegram `parse_mode: 'HTML'` messages.
 */
export function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitize plain-text user fields (e.g. fullName, subject) by stripping control chars and angle brackets.
 */
export function sanitizePlainText(input: unknown, maxLength: number = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validate image URLs so `javascript:` / `data:text/html` URIs cannot be saved or rendered.
 */
export function isSafeImageUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/[\s"'<>\\]/.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Sanitize rich HTML content (blog posts / announcements) to prevent Stored XSS
 * while preserving safe formatting tags (p, h1-h6, ul, ol, li, strong, em, a, img, blockquote, code, pre, br, hr, table).
 */
export function sanitizeRichHtml(input: unknown): string {
  if (typeof input !== 'string' || !input) return '';

  let html = input;

  // 1. Remove dangerous container tags and their inner contents completely
  html = html.replace(
    /<\s*(script|style|iframe|frame|frameset|object|embed|applet|form|svg|math|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );

  // 2. Remove self-closing or unclosed dangerous tags
  html = html.replace(
    /<\s*\/?\s*(script|style|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|option|meta|link|base|svg|math|noscript|template)\b[^>]*\/?>/gi,
    ''
  );

  // 3. Remove HTML comments that could hide conditional/IE/parser quirks
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  // 4. Strip all inline event handlers (onclick, onerror, onload, etc.) and srcdoc/formaction
  html = html.replace(
    /\s+(?:on[a-z0-9_-]+|srcdoc|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/gi,
    ''
  );

  // 5. Neutralize dangerous protocols in href / src / xlink:href / action / poster / background
  html = html.replace(
    /\b(href|src|xlink:href|action|poster|background)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
    (_match, attr: string, dq?: string, sq?: string, bare?: string) => {
      const rawVal = (dq ?? sq ?? bare ?? '').trim();
      const normalizedCheck = rawVal.replace(/[\u0000-\u0020]+/g, '').toLowerCase();

      if (
        normalizedCheck.startsWith('javascript:') ||
        normalizedCheck.startsWith('vbscript:') ||
        (normalizedCheck.startsWith('data:') &&
          !/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(normalizedCheck))
      ) {
        return `${attr}="#"`;
      }

      const safeAttrVal = rawVal.replace(/"/g, '&quot;');
      return `${attr}="${safeAttrVal}"`;
    }
  );

  // 6. Neutralize CSS expression() / javascript: inside inline style attributes
  html = html.replace(
    /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (_match, dq?: string, sq?: string) => {
      const val = (dq ?? sq ?? '').trim();
      if (/expression\s*\(|javascript\s*:|vbscript\s*:|@import|-moz-binding|behavior\s*:/i.test(val)) {
        return '';
      }
      return `style="${val.replace(/"/g, '&quot;')}"`;
    }
  );

  return html;
}

