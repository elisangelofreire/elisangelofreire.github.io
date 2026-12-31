import { SITE_CONFIG, buildCanonicalUrl, buildHreflangAlternates, normalizeLang } from './site.config.js';

/**
 * Canonical content & automatic multilingual translation architecture contract.
 *
 * Phase 1: Pure schema, validation, and policy utilities (zero API calls, zero runtime dependencies).
 * Phase 3: Consumed by the build-time content generator and optional AI translation engine.
 */

export const SUPPORTED_CONTENT_LANGS = Object.freeze(['en', 'fr', 'pt']);

export const CONTENT_STATUS = Object.freeze({
  DRAFT: 'draft',
  REVIEW: 'review',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
});

export const CONTENT_VISIBILITY = Object.freeze({
  PUBLIC: 'public',
  PRIVATE: 'private',
});

export const TRANSLATION_STATE = Object.freeze({
  SOURCE: 'source',
  GENERATED: 'generated',
  APPROVED: 'approved',
  FALLBACK: 'fallback',
});

/**
 * Technical patterns and cybersecurity terminology that MUST be preserved verbatim
 * by the Phase 3 translation engine (via AST/placeholder masking before translation
 * and structural verification afterward).
 */
export const PRESERVATION_POLICY = Object.freeze({
  preserveFencedCodeBlocks: true,
  preserveInlineCode: true,
  preserveUrlsAndEmails: true,
  preserveFilePathsAndFilenames: true,
  preserveCliCommandsAndFlags: true,
  preserveLogLinesAndTimestamps: true,
  preserveTechnicalIdentifiers: true,
  protectedCybersecurityTerms: Object.freeze([
    'SOC',
    'SIEM',
    'SOAR',
    'EDR',
    'XDR',
    'IAM',
    'RBAC',
    'MFA',
    'SSO',
    'Zero Trust',
    'MITRE ATT&CK',
    'CVE',
    'CVSS',
    'IOC',
    'TTP',
    'Wazuh',
    'auditd',
    'systemd',
    'journalctl',
    'Microsoft Azure',
    'Microsoft Entra ID',
    'Microsoft Sentinel',
    'Microsoft Defender for Cloud',
    'Docker',
    'LXD',
    'LXC',
    'Ubuntu',
    'CSP',
    'XSS',
    'CSRF',
    'OWASP',
    'TLS',
    'SSH',
    'DNS',
    'HTTP',
    'HTTPS',
    'LAN',
    'RJ45',
    'TCP/IP',
    'Bash',
    'PowerShell',
    'KQL',
  ]),
});

/**
 * Patterns indicating potentially sensitive or private content that must NEVER
 * be sent to any external translation API.
 */
export const SENSITIVE_CONTENT_GUARDS = Object.freeze({
  blockedStatuses: Object.freeze([CONTENT_STATUS.DRAFT, CONTENT_STATUS.ARCHIVED]),
  blockedVisibilities: Object.freeze([CONTENT_VISIBILITY.PRIVATE]),
  blockedDirectoryPrefixes: Object.freeze(['_', '.', 'private', 'drafts']),
});

/**
 * Determines whether a content item is eligible for build-time AI translation.
 * Strictly blocks drafts, private documents, files with `translate: false`,
 * or documents marked `containsSensitiveData: true`.
 */
export function isEligibleForTranslation(frontmatter) {
  if (!frontmatter || typeof frontmatter !== 'object') return false;
  if (frontmatter.status !== CONTENT_STATUS.PUBLISHED) return false;
  if (frontmatter.visibility && frontmatter.visibility !== CONTENT_VISIBILITY.PUBLIC) return false;
  if (frontmatter.translate === false) return false;
  if (frontmatter.containsSensitiveData === true) return false;
  if (!SUPPORTED_CONTENT_LANGS.includes(frontmatter.sourceLang)) return false;
  return true;
}

/**
 * Given an article's `sourceLang` ('en', 'fr', or 'pt'), returns the exact
 * two missing target languages to generate during the publishing workflow.
 */
export function getMissingTargetLanguages(sourceLang) {
  const normalizedSource = normalizeLang(sourceLang);
  return SUPPORTED_CONTENT_LANGS.filter((lang) => lang !== normalizedSource);
}

/**
 * Evaluates whether a target language translation should be regenerated based on:
 * 1. Human-approved lock (`approved === true` or manual override file exists) -> NEVER overwrite.
 * 2. Matching SHA-256 `sourceHash` in translation cache -> Reuse cached translation.
 * 3. Changed `sourceHash` or missing cache entry -> Regenerate (when translation engine is enabled).
 */
export function shouldRegenerateTranslation({
  targetLang,
  sourceHash,
  approvedTranslations = [],
  hasManualOverrideFile = false,
  cachedEntry = null,
}) {
  if (!SUPPORTED_CONTENT_LANGS.includes(targetLang)) {
    return { regenerate: false, reason: 'unsupported-language' };
  }
  if (hasManualOverrideFile) {
    return { regenerate: false, reason: 'manual-override-locked' };
  }
  if (Array.isArray(approvedTranslations) && approvedTranslations.includes(targetLang)) {
    return { regenerate: false, reason: 'human-approved-locked' };
  }
  if (cachedEntry && cachedEntry.approved === true) {
    return { regenerate: false, reason: 'cache-approved-locked' };
  }
  if (cachedEntry && cachedEntry.sourceHash && cachedEntry.sourceHash === sourceHash) {
    return { regenerate: false, reason: 'cache-hit-unchanged' };
  }
  return { regenerate: true, reason: cachedEntry ? 'source-changed' : 'cache-miss' };
}

/**
 * Builds localized SEO route descriptors (canonical + reciprocal hreflang)
 * for a published multilingual article across /en/, /fr/, /pt/.
 * @param {string} slug
 * @param {readonly string[]} [availableLangs]
 */
export function buildArticleSeoRoutes(slug, availableLangs = SUPPORTED_CONTENT_LANGS) {
  const cleanedSlug = String(slug || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const subPath = cleanedSlug ? `${SITE_CONFIG.routes.blog}/${cleanedSlug}` : SITE_CONFIG.routes.blog;
  const alternates = buildHreflangAlternates(subPath, [...availableLangs]);

  /** @type {Record<string, { lang: string; htmlLang: string; canonicalUrl: string; alternates: ReturnType<typeof buildHreflangAlternates> }>} */
  const routes = {};
  return availableLangs.reduce((acc, lang) => {
    const safeLang = normalizeLang(lang);
    acc[safeLang] = {
      lang: safeLang,
      htmlLang: SITE_CONFIG.locales[safeLang]?.htmlLang || safeLang,
      canonicalUrl: buildCanonicalUrl(safeLang, subPath),
      alternates,
    };
    return acc;
  }, routes);
}

/**
 * Resolves build-time translation configuration safely.
 * - Defaults `enabled` to `false` unless explicitly set to "true".
 * - When disabled, `TRANSLATION_PROVIDER` and `TRANSLATION_API_KEY` are strictly optional
 *   and never required or validated.
 * - Actual translation execution is deferred to Phase 3.
 * @param {Record<string, string | undefined>} [env]
 */
export function resolveTranslationConfig(env = {}) {
  const source = env && typeof env === 'object' ? env : {};
  const enabled = String(source.CONTENT_TRANSLATION_ENABLED || '').trim().toLowerCase() === 'true';

  if (!enabled) {
    return {
      enabled: false,
      provider: null,
      hasApiKey: false,
      credentialsRequired: false,
    };
  }

  const provider = String(source.TRANSLATION_PROVIDER || '').trim() || null;
  const hasApiKey = Boolean(String(source.TRANSLATION_API_KEY || '').trim());

  return {
    enabled: true,
    provider,
    hasApiKey,
    credentialsRequired: true,
  };
}
