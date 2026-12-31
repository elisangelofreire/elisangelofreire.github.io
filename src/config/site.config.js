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
   * Single configurable production site base URL used for all SEO metadata
   * (canonical URLs, hreflang, Open Graph, JSON-LD, sitemap.xml, robots.txt, RSS).
   *
   * Supported deployment modes:
   * - User site root:     'https://elisangelofreire.github.io/'
   * - Custom domain:      'https://elisangelofreire.com/'
   * - Repository subpath: 'https://elisangelofreire.github.io/portfolio/'
   *
   * Can also be overridden at build time via the `SITE_URL` environment variable
   * (production https:// URLs only; localhost/development hosts are rejected).
   */
  publicSiteUrl: 'https://elisangelofreire.github.io/',

  /**
   * Centralized SEO, Open Graph, Twitter Card, and RSS configuration.
   * Never references private photos or certificate images unless explicitly configured.
   */
  seo: {
    siteName: 'Elisângelo Freire — Cybersecurity Portfolio',
    defaultSocialImagePath: 'og-default.png',
    defaultSocialImageAlt:
      'Elisângelo Freire — Cybersecurity Analyst in Training | Security Operations, Linux & Azure Cloud Security',
    defaultSocialImageWidth: 1200,
    defaultSocialImageHeight: 630,
    rssFeeds: {
      en: 'rss/en.xml',
      fr: 'rss/fr.xml',
      pt: 'rss/pt.xml',
    },
  },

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
   * localized SEO metadata, canonical URLs, Open Graph locales, and hreflang tags.
   */
  locales: {
    en: {
      code: 'en',
      htmlLang: 'en',
      hreflang: 'en',
      ogLocale: 'en_US',
      pathPrefix: '/en',
      label: 'English',
      nativeLabel: 'English',
    },
    fr: {
      code: 'fr',
      htmlLang: 'fr-FR',
      hreflang: 'fr-FR',
      ogLocale: 'fr_FR',
      pathPrefix: '/fr',
      label: 'French',
      nativeLabel: 'Français',
    },
    pt: {
      code: 'pt',
      htmlLang: 'pt-PT',
      hreflang: 'pt-PT',
      ogLocale: 'pt_PT',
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
    privacy: 'privacy',
    legal: 'legal',
  },

  /**
   * Multilingual content publishing & translation architecture contract.
   * Automatic translation remains disabled by default unless explicitly enabled.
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

const FORBIDDEN_SEO_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.internal$/i,
  /\.run\.app$/i,
];

/**
 * Validates and normalizes the configured production site URL (with trailing slash).
 * Rejects localhost, loopback, local network, preview, or non-HTTPS URLs so development
 * hosts can never leak into production SEO metadata, sitemaps, or RSS feeds.
 */
export function resolveProductionSiteUrl(overrideUrl = '') {
  const candidate = String(overrideUrl || SITE_CONFIG.publicSiteUrl || '').trim();
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid production site URL "${candidate}". Expected an absolute https:// URL.`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`Production site URL must use https:// (received "${parsed.protocol}").`);
  }

  if (FORBIDDEN_SEO_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname))) {
    throw new Error(`Refusing development/local host "${parsed.hostname}" in production SEO URL.`);
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}/`;
}

/**
 * Resolves a site-relative path (e.g. "blog/", "og-default.png", "en/labs/lab-001/")
 * against the centralized production site URL while preserving any repository subpath.
 */
export function buildAbsoluteSiteUrl(relativePath = '', baseUrl = SITE_CONFIG.publicSiteUrl) {
  const normalizedBase = resolveProductionSiteUrl(baseUrl);
  const cleaned = String(relativePath || '').replace(/^\/+/, '');
  return cleaned ? `${normalizedBase}${cleaned}` : normalizedBase;
}

/**
 * Normalizes a language code against supportedLangs, falling back to defaultLang.
 */
export function normalizeLang(rawLang) {
  const cleaned = String(rawLang || '').trim().toLowerCase().split('-')[0];
  return SITE_CONFIG.supportedLangs.includes(cleaned) ? cleaned : SITE_CONFIG.defaultLang;
}

/**
 * Extracts a leading language segment (/en/, /fr/, /pt/) from a URL pathname if present.
 * Works both at domain root (/fr/blog/...) and under a repository subpath (/repo/fr/blog/...).
 */
export function extractLangFromPathname(pathname) {
  if (typeof pathname !== 'string') return '';
  const match = pathname.match(/(?:^|\/)(en|fr|pt)\/(?:blog|projects|labs)(?:\/|$)/i) || pathname.match(/^\/(en|fr|pt)(?:\/|$)/i);
  if (!match) return '';
  const candidate = match[1].toLowerCase();
  return SITE_CONFIG.supportedLangs.includes(candidate) ? candidate : '';
}

/**
 * Builds a clean language-prefixed static relative path (e.g. "fr/blog/wazuh-lab/").
 */
export function buildLocalizedPath(lang, subPath = '') {
  const safeLang = normalizeLang(lang);
  const cleanedSub = String(subPath || '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  return cleanedSub ? `/${safeLang}/${cleanedSub}/` : `/${safeLang}/`;
}

/**
 * Builds an absolute canonical URL for a localized static route, preserving any repository subpath.
 */
export function buildCanonicalUrl(lang, subPath = '', baseUrl = SITE_CONFIG.publicSiteUrl) {
  const rel = buildLocalizedPath(lang, subPath).replace(/^\/+/, '');
  return buildAbsoluteSiteUrl(rel, baseUrl);
}

/**
 * Generates reciprocal hreflang entries (en, fr-FR, pt-PT, plus x-default) for actual
 * available static localized pages only.
 */
export function buildHreflangAlternates(
  subPath = '',
  availableLangs = SITE_CONFIG.supportedLangs,
  baseUrl = SITE_CONFIG.publicSiteUrl
) {
  const validLangs = Array.from(
    new Set((availableLangs || []).filter((code) => SITE_CONFIG.supportedLangs.includes(code)))
  );
  const langs = validLangs.length > 0 ? validLangs : [SITE_CONFIG.defaultLang];

  const entries = langs.map((code) => ({
    lang: code,
    hreflang: SITE_CONFIG.locales[code]?.hreflang || code,
    href: buildCanonicalUrl(code, subPath, baseUrl),
  }));

  const defaultCode = langs.includes(SITE_CONFIG.defaultLang) ? SITE_CONFIG.defaultLang : langs[0];
  entries.push({
    lang: defaultCode,
    hreflang: 'x-default',
    href: buildCanonicalUrl(defaultCode, subPath, baseUrl),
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
