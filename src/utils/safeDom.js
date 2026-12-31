/**
 * Safe DOM & URL utilities.
 * All dynamic content is rendered via DOM nodes and textContent (zero innerHTML, zero eval).
 */

const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);

/**
 * Validates that a URL uses an explicit safe protocol or safe relative path.
 * Blocks javascript:, data:, vbscript:, and malformed URLs.
 */
export function safeHref(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('#') || trimmed.startsWith('./') || trimmed.startsWith('/')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Validates that an external credential verification link uses strict HTTPS.
 */
export function safeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname) {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Validates a relative local image path compatible with Vite's `base: './'`
 * (blocks protocol injection and parent directory traversal `..`).
 */
export function safeRelativeAssetPath(rawPath) {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) || trimmed.startsWith('//') || trimmed.includes('..')) {
    return '';
  }
  const normalized = trimmed.replace(/^\/+/, '');
  if (!/\.(webp|png|jpe?g)$/i.test(normalized)) {
    return '';
  }
  return normalized.startsWith('./') ? normalized : `./${normalized}`;
}

/**
 * Creates a DOM element with optional className and plain text content.
 */
export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null && text !== '') {
    node.textContent = String(text);
  }
  return node;
}

/**
 * Creates a safe external link (target="_blank" rel="noopener noreferrer")
 * only if the URL passes strict protocol validation.
 */
export function safeExternalLink(url, label, className = '') {
  const validated = safeHref(url);
  if (!validated) return null;

  const anchor = el('a', className, label);
  anchor.href = validated;
  if (validated.startsWith('http://') || validated.startsWith('https://')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  return anchor;
}

/**
 * Clears all child nodes of an element safely without touching innerHTML.
 */
export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/**
 * Resolves a dotted key path (e.g. "home.headline") from a nested object.
 */
export function getByPath(obj, path) {
  if (!obj || typeof path !== 'string') return undefined;
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

/**
 * Resolves a localized field ({ en, fr, pt }) with fallback to English or plain string.
 */
export function pickLocale(value, lang, fallback = 'en') {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  if (value[lang] !== undefined && value[lang] !== '') return value[lang];
  if (value[fallback] !== undefined && value[fallback] !== '') return value[fallback];
  const firstKey = Object.keys(value)[0];
  return firstKey ? value[firstKey] : '';
}

/**
 * Copies plain text to clipboard with a safe fallback when clipboard API is unavailable.
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Triggers a mailto: navigation via a temporary anchor element (avoids window.open / iframe blocks).
 */
export function triggerMailto(mailtoHref) {
  const validated = safeHref(mailtoHref);
  if (!validated || !validated.startsWith('mailto:')) return false;

  const anchor = document.createElement('a');
  anchor.href = validated;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return true;
}
