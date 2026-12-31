/**
 * Centralized site configuration.
 * Update repository URLs, CV download paths, or optional features from this single file.
 */
export const SITE_CONFIG = {
  brandInitials: 'EAF',
  displayName: 'Elisângelo Freire',
  fullName: 'Elisângelo Afonseca Freire',
  location: 'Marseille, France',
  email: 'elisfreire1@gmail.com',
  githubUsername: 'elisangelofreire',
  githubProfileUrl: 'https://github.com/elisangelofreire',
  linkedinUrl: 'https://www.linkedin.com/in/elis%C3%A2ngelo-freire-elisfreire1',
  credlyUrl: 'https://www.credly.com/users/elisangelo-afonseca-freire',

  /**
   * Public site base URL used for SEO metadata (canonical / hreflang / sitemap).
   * Update if deploying to a custom domain or project subpath.
   */
  publicSiteUrl: 'https://elisangelofreire.github.io/',

  /**
   * Language configuration.
   * English is the default and primary language.
   * Spanish ('es') remains disabled until complete translations are authored.
   */
  defaultLang: 'en',
  supportedLangs: ['en', 'fr', 'pt'],
  disabledLangs: ['es'],

  /**
   * Locale metadata for language-specific static routes (/en/, /fr/, /pt/),
   * localized SEO metadata, canonical URLs, and hreflang tags.
   */
  locales: {
    en: {
      code: 'en',
      htmlLang: 'en',
      hreflang: 'en',
      pathPrefix: '/en',
      label: 'English',
      nativeLabel: 'English',
    },
    fr: {
      code: 'fr',
      htmlLang: 'fr',
      hreflang: 'fr',
      pathPrefix: '/fr',
      label: 'French',
      nativeLabel: 'Français',
    },
    pt: {
      code: 'pt',
      htmlLang: 'pt-PT',
      hreflang: 'pt-PT',
      pathPrefix: '/pt',
      label: 'European Portuguese',
      nativeLabel: 'Português (Europeu)',
    },
  },

  /**
   * Canonical standalone page route segments (used in Phase 2+ MPA pages).
   */
  routes: {
    home: '',
    blog: 'blog',
    projects: 'projects',
    labs: 'labs',
    cv: 'cv',
  },

  /**
   * Multilingual content publishing & translation architecture contract.
   * Phase 1: Architecture prepared only; translation engine remains inactive
   * until Phase 3 and explicit API approval.
   */
  multilingualContent: {
    translationEngineEnabled: false,
    requireExplicitApiApproval: true,
    contentRoot: 'content',
    articlesDir: 'content/articles',
    cacheDir: '.cache/translations',
    generatedManifestPath: 'src/data/generated/articles-manifest.json',
    fallbackToSourceLanguage: true,
    skipPrivateAndDrafts: true,
  },

  /**
   * Storage keys (browser-local preferences only, never sensitive data).
   */
  storageKeys: {
    lang: 'eaf_portfolio_lang',
    theme: 'eaf_portfolio_theme',
  },

  /**
   * Curated local data only. Do not fetch GitHub APIs at runtime unless explicitly enabled.
   */
  enableRuntimeGitHubFetch: false,

  /**
   * CV file access configuration (English and French versions).
   * Set `directUrl` only if you intentionally publish a redacted public PDF.
   * Leave `directUrl` empty to keep the protected authorization-request workflow active.
   */
  cvFiles: {
    en: {
      directUrl: '',
      cloudRequestUrl: '',
      label: 'English CV (PDF)',
    },
    fr: {
      directUrl: '',
      cloudRequestUrl: '',
      label: 'CV Français (PDF)',
    },
  },
};

/**
 * Normalizes a language code against supportedLangs, falling back to defaultLang.
 */
export function normalizeLang(rawLang) {
  const cleaned = String(rawLang || '').trim().toLowerCase().split('-')[0];
  return SITE_CONFIG.supportedLangs.includes(cleaned) ? cleaned : SITE_CONFIG.defaultLang;
}

/**
 * Extracts a leading language segment (/en/, /fr/, /pt/) from a URL pathname if present.
 */
export function extractLangFromPathname(pathname) {
  if (typeof pathname !== 'string') return '';
  const match = pathname.match(/^\/(en|fr|pt)(?:\/|$)/i);
  if (!match) return '';
  const candidate = match[1].toLowerCase();
  return SITE_CONFIG.supportedLangs.includes(candidate) ? candidate : '';
}

/**
 * Builds a clean language-prefixed static path (e.g. "/fr/blog/wazuh-lab/").
 */
export function buildLocalizedPath(lang, subPath = '') {
  const safeLang = normalizeLang(lang);
  const cleanedSub = String(subPath || '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  return cleanedSub ? `/${safeLang}/${cleanedSub}/` : `/${safeLang}/`;
}

/**
 * Builds an absolute canonical URL for a localized static route.
 */
export function buildCanonicalUrl(lang, subPath = '') {
  const base = SITE_CONFIG.publicSiteUrl.replace(/\/+$/, '');
  return `${base}${buildLocalizedPath(lang, subPath)}`;
}

/**
 * Generates reciprocal hreflang entries (en, fr, pt-PT, plus x-default) for localized static pages.
 */
export function buildHreflangAlternates(subPath = '', availableLangs = SITE_CONFIG.supportedLangs) {
  const validLangs = (availableLangs || []).filter((code) => SITE_CONFIG.supportedLangs.includes(code));
  const langs = validLangs.length > 0 ? validLangs : SITE_CONFIG.supportedLangs;

  const entries = langs.map((code) => ({
    lang: code,
    hreflang: SITE_CONFIG.locales[code]?.hreflang || code,
    href: buildCanonicalUrl(code, subPath),
  }));

  const defaultCode = langs.includes(SITE_CONFIG.defaultLang) ? SITE_CONFIG.defaultLang : langs[0];
  entries.push({
    lang: defaultCode,
    hreflang: 'x-default',
    href: buildCanonicalUrl(defaultCode, subPath),
  });

  return entries;
}

/**
 * Builds a verified GitHub repository URL from the centralized profile configuration.
 * Returns an empty string if repositoryName is missing.
 */
export function buildGitHubRepoUrl(repositoryName) {
  if (!repositoryName || !SITE_CONFIG.githubProfileUrl) return '';
  return `${SITE_CONFIG.githubProfileUrl.replace(/\/$/, '')}/${encodeURIComponent(repositoryName)}`;
}
