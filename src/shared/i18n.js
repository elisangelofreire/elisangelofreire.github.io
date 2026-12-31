import {
  SITE_CONFIG,
  buildCanonicalUrl,
  extractLangFromPathname,
  normalizeLang,
} from '../config/site.config.js';
import { getByPath } from '../utils/safeDom.js';

/**
 * Vite-compatible explicit dynamic import map so each language dictionary
 * is code-split into an independent chunk and loaded strictly on demand.
 * @type {Record<string, () => Promise<{ default: Record<string, unknown> }>>}
 */
const DICTIONARY_LOADERS = {
  en: () => import('../i18n/en.json'),
  fr: () => import('../i18n/fr.json'),
  pt: () => import('../i18n/pt.json'),
};

/**
 * In-memory cache of loaded language dictionaries.
 * @type {Record<string, Record<string, unknown>>}
 */
const TRANSLATIONS = {};

/**
 * Deduplicates concurrent requests for the same language dictionary.
 * @type {Map<string, Promise<Record<string, unknown> | null>>}
 */
const inFlightLoads = new Map();

/**
 * Dynamically loads and caches a single language dictionary on demand.
 * Falls back gracefully to English (or any cached dictionary) if a chunk fails to load.
 * @param {string} lang
 * @returns {Promise<Record<string, unknown> | null>}
 */
export async function loadLanguageDictionary(lang) {
  const safeLang = normalizeLang(lang);
  if (TRANSLATIONS[safeLang]) {
    return TRANSLATIONS[safeLang];
  }

  const existing = inFlightLoads.get(safeLang);
  if (existing) {
    return existing;
  }

  const loader = DICTIONARY_LOADERS[safeLang] || DICTIONARY_LOADERS[SITE_CONFIG.defaultLang];
  const loadPromise = loader()
    .then((mod) => {
      const dict = /** @type {Record<string, unknown>} */ (mod && 'default' in mod ? mod.default : mod);
      if (dict && typeof dict === 'object') {
        TRANSLATIONS[safeLang] = dict;
        return dict;
      }
      return null;
    })
    .catch(async (error) => {
      console.warn(`[i18n] Failed to load "${safeLang}" dictionary:`, error);
      if (safeLang !== SITE_CONFIG.defaultLang) {
        return loadLanguageDictionary(SITE_CONFIG.defaultLang);
      }
      return TRANSLATIONS[SITE_CONFIG.defaultLang] || null;
    })
    .finally(() => {
      inFlightLoads.delete(safeLang);
    });

  inFlightLoads.set(safeLang, loadPromise);
  return loadPromise;
}

/**
 * Resolves initial language with precedence:
 * 1. Explicit localized URL prefix (/en/, /fr/, /pt/)
 * 2. Explicit query parameter (?lang=en|fr|pt)
 * 3. Saved user preference in localStorage
 * 4. Configured default language ('en')
 * @returns {string}
 */
export function resolveInitialLanguage() {
  const pathLang = extractLangFromPathname(window.location.pathname);
  if (pathLang) {
    return pathLang;
  }

  const params = new URLSearchParams(window.location.search);
  const queryLang = (params.get('lang') || '').toLowerCase();
  if (SITE_CONFIG.supportedLangs.includes(queryLang)) {
    return queryLang;
  }

  try {
    const stored = (localStorage.getItem(SITE_CONFIG.storageKeys.lang) || '').toLowerCase();
    if (SITE_CONFIG.supportedLangs.includes(stored)) {
      return stored;
    }
  } catch {
    // Storage unavailable
  }

  return SITE_CONFIG.defaultLang;
}

/**
 * Looks up a translation key in the active language with cached English fallback.
 * @param {string} lang
 * @param {string} key
 * @returns {any}
 */
function translateKey(lang, key) {
  const safeLang = normalizeLang(lang);
  const active = getByPath(TRANSLATIONS[safeLang], key);
  if (active !== undefined) return active;
  const fallback = getByPath(TRANSLATIONS[SITE_CONFIG.defaultLang], key);
  return fallback !== undefined ? fallback : '';
}

/**
 * Creates a bound translator function `t(key)` reading from a state getter.
 * @param {() => string} getLang
 * @returns {(key: string) => any}
 */
export function createTranslator(getLang) {
  return (key) => translateKey(getLang(), key);
}

/**
 * Updates <html lang>, <title>, OpenGraph/Twitter tags, and preserves clean
 * self-referencing canonical URLs (never mutating canonicals to ?lang= query strings).
 * Optional `pageMeta` allows standalone MPA pages to provide route-specific overrides.
 * @param {string} lang
 * @param {{ title?: string; description?: string; canonicalSubPath?: string } | null} [pageMeta]
 */
export function updateDocumentMetadata(lang, pageMeta = null) {
  const safeLang = normalizeLang(lang);
  const dict = TRANSLATIONS[safeLang] || TRANSLATIONS[SITE_CONFIG.defaultLang] || {};

  const dictTitle = typeof dict.pageTitle === 'string' ? dict.pageTitle : '';
  const dictDesc = typeof dict.metaDescription === 'string' ? dict.metaDescription : '';
  const dictHtmlLang = typeof dict.htmlLang === 'string' ? dict.htmlLang : '';

  const title = pageMeta?.title || dictTitle || document.title;
  const description = pageMeta?.description || dictDesc || '';

  document.documentElement.lang = SITE_CONFIG.locales[safeLang]?.htmlLang || dictHtmlLang || safeLang;
  document.title = title;

  /**
   * @param {string} selector
   * @param {string} content
   */
  const setMeta = (selector, content) => {
    const node = document.querySelector(selector);
    if (node && content) node.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:locale"]', SITE_CONFIG.locales[safeLang]?.ogLocale || 'en_US');
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);

  // Only update canonical if explicitly provided for a dedicated static localized route
  const canonical = document.getElementById('canonical-link');
  if (canonical && pageMeta?.canonicalSubPath !== undefined) {
    canonical.setAttribute('href', buildCanonicalUrl(safeLang, pageMeta.canonicalSubPath));
  }
}

/**
 * Persists language choice in localStorage and optionally updates the browser query string.
 */
export function persistLanguagePreference(nextLang, { persist = false, updateUrl = false } = {}) {
  const safeLang = normalizeLang(nextLang);

  if (persist) {
    try {
      localStorage.setItem(SITE_CONFIG.storageKeys.lang, safeLang);
    } catch {
      // Ignore storage error
    }
  }

  if (updateUrl && window.history && typeof window.history.replaceState === 'function') {
    try {
      const url = new URL(window.location.href);
      // Only mutate ?lang= when not already on a dedicated /en/, /fr/, /pt/ static route
      if (!extractLangFromPathname(url.pathname)) {
        if (safeLang === SITE_CONFIG.defaultLang) {
          url.searchParams.delete('lang');
        } else {
          url.searchParams.set('lang', safeLang);
        }
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore in non-standard preview environments
    }
  }

  return safeLang;
}

const LANG_BUTTON_LABELS = {
  en: { label: 'English', htmlLang: 'en' },
  fr: { label: 'Français', htmlLang: 'fr' },
  pt: { label: 'Português (Portugal)', htmlLang: 'pt-PT' },
};

/**
 * Synchronizes active state, aria-pressed, lang, and accessible full names on language toggle buttons.
 */
export function syncLanguageButtons(lang) {
  const safeLang = normalizeLang(lang);
  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    const code = (btn.getAttribute('data-lang') || '').toLowerCase();
    const isCurrent = code === safeLang;
    btn.classList.toggle('active', isCurrent);
    btn.setAttribute('aria-pressed', String(isCurrent));
    const meta = LANG_BUTTON_LABELS[code];
    if (meta) {
      btn.setAttribute('aria-label', meta.label);
      btn.setAttribute('lang', meta.htmlLang);
      btn.removeAttribute('title');
    }
  });
}

/**
 * Ensures all external target="_blank" links include a localized screen-reader announcement
 * ("opens in a new tab") without duplicating visual text or tooltips.
 * @param {(key: string) => any} t
 */
export function syncExternalLinkHints(t) {
  const newTabText = t('a11y.opensInNewTab');
  if (typeof newTabText !== 'string' || !newTabText) return;

  document.querySelectorAll('a[target="_blank"]').forEach((anchor) => {
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.hasAttribute('aria-label')) {
      const baseLabel = anchor.getAttribute('data-base-aria-label') || anchor.getAttribute('aria-label') || '';
      if (!anchor.hasAttribute('data-base-aria-label')) {
        anchor.setAttribute('data-base-aria-label', baseLabel);
      }
      if (baseLabel && !baseLabel.toLowerCase().includes(newTabText.toLowerCase())) {
        anchor.setAttribute('aria-label', `${baseLabel} (${newTabText})`);
      }
      return;
    }

    let hint = anchor.querySelector('.sr-new-tab-hint');
    if (!hint) {
      hint = document.createElement('span');
      hint.className = 'sr-only sr-new-tab-hint';
      anchor.appendChild(hint);
    }
    hint.textContent = ` (${newTabText})`;
  });
}

/**
 * Applies static data-i18n, data-i18n-placeholder, data-i18n-aria, and common a11y labels.
 */
export function applyStaticTranslations(t) {
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    const val = t(key);
    if (typeof val === 'string' && val !== '') {
      node.textContent = val;
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.getAttribute('data-i18n-placeholder');
    const val = t(key);
    if (typeof val === 'string' && val !== '') {
      node.setAttribute('placeholder', val);
    }
  });

  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    const key = node.getAttribute('data-i18n-aria');
    const val = t(key);
    if (typeof val === 'string' && val !== '') {
      node.setAttribute('aria-label', val);
      node.setAttribute('data-base-aria-label', val);
      if (node.hasAttribute('data-tooltip')) {
        node.setAttribute('data-tooltip', val);
        // Remove native title so custom WCAG 1.4.13 tooltip never doubles up
        node.removeAttribute('title');
      } else {
        node.removeAttribute('title');
      }
    }
  });

  document.querySelectorAll('.lang-switcher[role="group"]').forEach((group) => {
    if (group.querySelector('[data-lang]')) {
      const label = t('a11y.languageSelector');
      if (typeof label === 'string' && label) {
        group.setAttribute('aria-label', label);
      }
    }
  });

  const menuBtn = document.getElementById('mobile-menu-btn');
  if (menuBtn) menuBtn.setAttribute('aria-label', t('a11y.openMenu'));

  const closeSidebarBtn = document.getElementById('sidebar-close-btn');
  if (closeSidebarBtn) closeSidebarBtn.setAttribute('aria-label', t('a11y.closeMenu'));

  document.querySelectorAll('.modal-close-btn').forEach((btn) => {
    btn.setAttribute('aria-label', t('a11y.closeDialog'));
  });

  syncExternalLinkHints(t);
}
