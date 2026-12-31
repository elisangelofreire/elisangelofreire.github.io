import {
  SITE_CONFIG,
  buildCanonicalUrl,
  extractLangFromPathname,
  normalizeLang,
} from '../config/site.config.js';
import enDict from '../i18n/en.json';
import frDict from '../i18n/fr.json';
import ptDict from '../i18n/pt.json';
import { getByPath } from '../utils/safeDom.js';

export const TRANSLATIONS = {
  en: enDict,
  fr: frDict,
  pt: ptDict,
};

/**
 * Resolves initial language with precedence:
 * 1. Explicit localized URL prefix (/en/, /fr/, /pt/)
 * 2. Explicit query parameter (?lang=en|fr|pt)
 * 3. Saved user preference in localStorage
 * 4. Configured default language ('en')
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
 * Looks up a translation key in the active language with English fallback.
 */
export function translateKey(lang, key) {
  const safeLang = normalizeLang(lang);
  const active = getByPath(TRANSLATIONS[safeLang], key);
  if (active !== undefined) return active;
  const fallback = getByPath(TRANSLATIONS[SITE_CONFIG.defaultLang], key);
  return fallback !== undefined ? fallback : '';
}

/**
 * Creates a bound translator function `t(key)` reading from a state getter.
 */
export function createTranslator(getLang) {
  return (key) => translateKey(getLang(), key);
}

/**
 * Updates <html lang>, <title>, OpenGraph/Twitter tags, and canonical link.
 * Optional `pageMeta` allows standalone MPA pages to provide route-specific overrides.
 */
export function updateDocumentMetadata(lang, pageMeta = null) {
  const safeLang = normalizeLang(lang);
  const dict = TRANSLATIONS[safeLang] || TRANSLATIONS.en;

  const title = pageMeta?.title || dict.pageTitle || document.title;
  const description = pageMeta?.description || dict.metaDescription || '';

  document.documentElement.lang = SITE_CONFIG.locales[safeLang]?.htmlLang || dict.htmlLang || safeLang;
  document.title = title;

  const setMeta = (selector, content) => {
    const node = document.querySelector(selector);
    if (node && content) node.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);

  const canonical = document.getElementById('canonical-link');
  if (canonical) {
    if (pageMeta?.canonicalSubPath !== undefined) {
      canonical.setAttribute('href', buildCanonicalUrl(safeLang, pageMeta.canonicalSubPath));
    } else {
      const base = SITE_CONFIG.publicSiteUrl.replace(/\/$/, '') + '/';
      canonical.setAttribute('href', safeLang === SITE_CONFIG.defaultLang ? base : `${base}?lang=${safeLang}`);
    }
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

/**
 * Synchronizes active state and aria-pressed on all language toggle buttons.
 */
export function syncLanguageButtons(lang) {
  const safeLang = normalizeLang(lang);
  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-lang') === safeLang;
    btn.classList.toggle('active', isCurrent);
    btn.setAttribute('aria-pressed', String(isCurrent));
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
      node.setAttribute('title', val);
      node.setAttribute('data-tooltip', val);
    }
  });

  const menuBtn = document.getElementById('mobile-menu-btn');
  if (menuBtn) menuBtn.setAttribute('aria-label', t('a11y.openMenu'));

  const closeSidebarBtn = document.getElementById('sidebar-close-btn');
  if (closeSidebarBtn) closeSidebarBtn.setAttribute('aria-label', t('a11y.closeMenu'));

  document.querySelectorAll('.modal-close-btn').forEach((btn) => {
    btn.setAttribute('aria-label', t('a11y.closeDialog'));
  });
}
