/**
 * Phase 3.3 — Build-Time Multilingual Translation Configuration & Cost Controls
 *
 * Security & Cost Guarantees:
 * - CONTENT_TRANSLATION_ENABLED defaults strictly to false.
 * - Zero credentials are required or read when disabled.
 * - Never reads or accepts VITE_* prefixed environment variables for secrets.
 * - Never logs or serializes API keys; provides secret redaction & content secret scanning.
 */

import path from 'node:path';
import { SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-helium';

export const APPROVED_HTTPS_TRANSLATION_HOSTS = Object.freeze([
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'api.anthropic.com',
  'api.mistral.ai',
  'api.deepl.com',
  'api-free.deepl.com',
]);

export const LANGUAGE_LABELS = Object.freeze({
  en: 'English (en)',
  fr: 'French (fr-FR)',
  pt: 'European Portuguese (pt-PT)',
});

function parsePositiveInt(raw, fallback) {
  const n = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseAllowedHosts(raw) {
  return String(raw || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

const PRIVATE_OR_METADATA_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(?:1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/i,
  /^\[?f[cd][0-9a-f]{2}:/i,
  /^\[?fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

/**
 * Validates that a configured external translation endpoint uses strict HTTPS,
 * does not target loopback/private/cloud-metadata IP ranges, and matches an
 * approved provider host.
 */
export function validateTranslationEndpoint(rawEndpoint, { allowedHosts = [] } = {}) {
  const trimmed = String(rawEndpoint || '').trim();
  if (!trimmed) {
    throw new Error('Missing TRANSLATION_ENDPOINT for external translation provider.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid TRANSLATION_ENDPOINT URL syntax.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('TRANSLATION_ENDPOINT must use https://.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('TRANSLATION_ENDPOINT must not embed credentials in the URL.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || PRIVATE_OR_METADATA_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
    throw new Error(`TRANSLATION_ENDPOINT host "${host || 'unknown'}" is not permitted.`);
  }

  const allowlist = new Set([
    ...APPROVED_HTTPS_TRANSLATION_HOSTS,
    ...(Array.isArray(allowedHosts) ? allowedHosts.map((h) => String(h || '').trim().toLowerCase()).filter(Boolean) : []),
  ]);

  if (!allowlist.has(host)) {
    throw new Error(
      `TRANSLATION_ENDPOINT host "${host}" is not in the approved HTTPS provider allowlist. Configure TRANSLATION_ALLOWED_HOSTS explicitly if using a vetted HTTPS gateway.`
    );
  }

  return parsed;
}

/**
 * Resolves build-time translation configuration from `process.env` (or an injected env map for testing).
 * Rejects any attempt to read credentials from `VITE_*` variables.
 */
export function loadTranslationEngineConfig(env = process.env, rootDir = process.cwd()) {
  const source = env && typeof env === 'object' ? env : {};
  const enabled = String(source.CONTENT_TRANSLATION_ENABLED || '').trim().toLowerCase() === 'true';
  const provider = String(source.TRANSLATION_PROVIDER || 'gemini').trim().toLowerCase();
  const model = String(source.TRANSLATION_MODEL || (provider === 'gemini' ? DEFAULT_GEMINI_MODEL : '')).trim();
  const endpoint = String(source.TRANSLATION_ENDPOINT || '').trim();
  const allowedHosts = parseAllowedHosts(source.TRANSLATION_ALLOWED_HOSTS);

  // Only inspect server/build-time credentials when enabled; NEVER read VITE_* variables.
  let apiKey = '';
  if (enabled) {
    apiKey = String(
      source.TRANSLATION_API_KEY || (provider === 'gemini' ? source.GEMINI_API_KEY || '' : '')
    ).trim();
  }

  // Flag accidental VITE_ secret exposure in environment so CI catches misconfiguration early.
  const leakedViteSecretKeys = Object.keys(source).filter((key) =>
    /^VITE_.*(API_KEY|SECRET|TOKEN|TRANSLATION_KEY)/i.test(key) && String(source[key] || '').trim().length > 0
  );

  const cachePath = path.resolve(
    rootDir,
    String(source.TRANSLATION_CACHE_PATH || '.cache/translations-cache.json').trim()
  );

  return {
    enabled,
    provider,
    model,
    endpoint,
    allowedHosts,
    apiKey,
    hasApiKey: Boolean(apiKey),
    leakedViteSecretKeys,
    limits: {
      maxRequestsPerRun: parsePositiveInt(source.TRANSLATION_MAX_REQUESTS_PER_RUN, 12),
      maxCharsPerRun: parsePositiveInt(source.TRANSLATION_MAX_CHARS_PER_RUN, 60000),
      maxCharsPerItem: parsePositiveInt(source.TRANSLATION_MAX_CHARS_PER_ITEM, 25000),
      timeoutMs: parsePositiveInt(source.TRANSLATION_TIMEOUT_MS, 45000),
    },
    cachePath,
    supportedLangs: [...SUPPORTED_CONTENT_LANGS],
  };
}

/**
 * Redacts any configured API key or common credential token formats from error messages or logs.
 */
export function redactSecrets(input, apiKey = '') {
  let output = String(input ?? '');
  if (apiKey && apiKey.length >= 6) {
    output = output.split(apiKey).join('[REDACTED_SECRET]');
  }
  output = output
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\b(?:sk|ghp|gho|github_pat)_[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_TOKEN]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, '$1[REDACTED_TOKEN]');
  return output;
}

/**
 * Defense-in-depth scanner preventing accidental transmission of credentials, private keys,
 * or sensitive tokens to external translation providers.
 */
const SECRET_PATTERNS = [
  { name: 'private-key-block', regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: 'google-api-key', regex: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: 'github-token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{24,}\b/ },
  { name: 'github-fine-grained-token', regex: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { name: 'openai-style-key', regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: 'aws-access-key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'jwt-token', regex: /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b/ },
  {
    name: 'hardcoded-secret-assignment',
    regex: /\b(?:API_KEY|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|DB_PASSWORD)\s*[:=]\s*["']?[A-Za-z0-9/+._-]{16,}["']?/,
  },
];

export function detectSensitiveSecrets(text) {
  const haystack = String(text ?? '');
  const matches = [];
  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(haystack)) {
      matches.push(rule.name);
    }
  }
  return matches;
}

/**
 * Non-destructive privacy warning detector run before outbound translation.
 * Returns only category identifiers (never logs or returns matched values).
 */
const PRIVACY_WARNING_PATTERNS = [
  {
    name: 'possible-phone-number',
    regex: /(?:\+33|\+351|\+\d{1,3}[\s.-]?)\s*(?:\(0\)\s*)?\d(?:[\s.-]?\d){7,11}\b|\b0[1-9](?:[\s.-]\d{2}){4}\b/,
  },
  {
    name: 'possible-residential-address',
    regex: /\b\d{1,4}\s+(?:rue|avenue|boulevard|impasse|allée|chemin|street|road|ave\.|blvd\.|rua|avenida)\s+[A-Za-zÀ-ÿ]/i,
  },
  {
    name: 'possible-date-of-birth',
    regex: /\b(?:date of birth|date de naissance|data de nascimento|born on|né le|nascido em)\s*[:\-]?\s*\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/i,
  },
  {
    name: 'possible-personal-id',
    regex: /\b(?:social security|numéro de sécurité sociale|nif|nir|passport(?:\s+number)?)\s*[:\-]\s*[A-Z0-9 -]{6,}\b/i,
  },
];

export function detectPrivacyWarnings(text) {
  const haystack = String(text ?? '');
  const warnings = [];
  for (const rule of PRIVACY_WARNING_PATTERNS) {
    if (rule.regex.test(haystack)) {
      warnings.push(rule.name);
    }
  }
  return warnings;
}
