/**
 * Phase 3.3 — Provider-Independent Translation Adapter Registry
 *
 * Preferred configurable provider: Gemini (`@google/genai` Interactions API, build-time only).
 * Supports alternative providers (`openai-compatible`, custom injected adapter, and `mock` for offline tests).
 *
 * Security Guarantees:
 * - Build-time Node.js execution ONLY (never imported in client/browser code).
 * - Never executes live requests unless explicitly enabled with valid credentials.
 * - Redacts secrets from any error message before throwing.
 */

import {
  DEFAULT_GEMINI_MODEL,
  LANGUAGE_LABELS,
  redactSecrets,
  validateTranslationEndpoint,
} from './config.mjs';

const TRANSLATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Exact key identifier from the input payload.' },
          value: { type: 'string', description: 'Accurate translated string with all @@PROT_NNNN@@ tokens preserved verbatim.' },
        },
        required: ['key', 'value'],
      },
    },
  },
  required: ['entries'],
};

export function buildTranslationSystemInstruction(sourceLang, targetLang, contentType) {
  const srcLabel = LANGUAGE_LABELS[sourceLang] || sourceLang;
  const tgtLabel = LANGUAGE_LABELS[targetLang] || targetLang;

  return [
    `You are a strict technical translator for a cybersecurity and Microsoft Azure cloud security portfolio.`,
    `Translate the provided JSON entries from ${srcLabel} into ${tgtLabel} for content type "${contentType}".`,
    targetLang === 'pt'
      ? 'Use European Portuguese (pt-PT) spelling, terminology, and formal professional register.'
      : targetLang === 'fr'
        ? 'Use standard French (fr-FR) professional technical register.'
        : 'Use clear, concise professional English.',
    'CRITICAL ACCURACY & PRESERVATION RULES:',
    '1. Preserve every placeholder token matching @@PROT_NNNN@@ verbatim, in exact spelling and count. Never remove, rename, split, or invent placeholders.',
    '2. Preserve all Markdown structure (headings #, lists, tables, blockquotes, links, emphasis) without adding raw HTML tags.',
    '3. Translate human-readable titles, descriptions, headings, prose, link labels, and image alt text accurately.',
    '4. NEVER invent, embellish, exaggerate, or alter technical facts, metrics, experience, certifications, lab results, or dates.',
    '5. Return valid JSON matching the requested schema with the exact same keys in the same order.',
  ].join('\n');
}

function entriesArrayToMap(entries, expectedKeys) {
  if (!Array.isArray(entries)) {
    throw new Error('Provider returned invalid JSON structure: missing "entries" array.');
  }
  const map = new Map();
  for (const item of entries) {
    if (!item || typeof item.key !== 'string' || typeof item.value !== 'string') {
      throw new Error('Provider returned malformed translation entry.');
    }
    map.set(item.key, item.value);
  }
  for (const expectedKey of expectedKeys) {
    if (!map.has(expectedKey)) {
      throw new Error(`Provider omitted required translation key "${expectedKey}".`);
    }
  }
  return map;
}

async function withExponentialBackoff(fn, { retries = 2, baseDelayMs = 600 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      const status = Number(err?.status || err?.statusCode || 0);
      const isRetryable = status === 429 || (status >= 500 && status < 600) || /timeout|ETIMEDOUT|ECONNRESET/i.test(msg);
      if (!isRetryable || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt));
    }
  }
  throw lastError;
}

/**
 * Gemini Provider Adapter using `@google/genai` Interactions API (`ai.interactions.create`).
 * Uses `store: false` for stateless build-time translation with zero server retention.
 */
function createGeminiProvider(config) {
  return {
    name: 'gemini',
    model: config.model || DEFAULT_GEMINI_MODEL,
    async translateEntries({ sourceLang, targetLang, contentType, entries }) {
      if (!config.apiKey) {
        throw new Error('Missing TRANSLATION_API_KEY (or GEMINI_API_KEY) for Gemini translation provider.');
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey: config.apiKey,
      });

      const systemInstruction = buildTranslationSystemInstruction(sourceLang, targetLang, contentType);
      const userPayload = JSON.stringify({ entries });
      const expectedKeys = entries.map((e) => e.key);

      try {
        const interaction = await withExponentialBackoff(() =>
          ai.interactions.create({
            model: config.model || DEFAULT_GEMINI_MODEL,
            input: userPayload,
            system_instruction: systemInstruction,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: TRANSLATION_JSON_SCHEMA,
            },
          })
        );

        const rawText = (interaction.output_text || '').trim();
        if (!rawText) {
          throw new Error('Gemini provider returned an empty response.');
        }
        const parsed = JSON.parse(rawText);
        return entriesArrayToMap(parsed.entries, expectedKeys);
      } catch (err) {
        throw new Error(`Gemini translation error: ${redactSecrets(err?.message || String(err), config.apiKey)}`);
      }
    },
  };
}

/**
 * Optional OpenAI-compatible HTTP provider adapter (keeps architecture provider-independent).
 */
function createOpenAiCompatibleProvider(config) {
  return {
    name: 'openai-compatible',
    model: config.model || 'gpt-4o-mini',
    async translateEntries({ sourceLang, targetLang, contentType, entries }) {
      if (!config.apiKey) {
        throw new Error('Missing TRANSLATION_API_KEY for openai-compatible translation provider.');
      }
      const parsedUrl = validateTranslationEndpoint(config.endpoint, {
        allowedHosts: config.allowedHosts,
      });

      const systemInstruction = buildTranslationSystemInstruction(sourceLang, targetLang, contentType);
      const expectedKeys = entries.map((e) => e.key);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.limits.timeoutMs);

      try {
        const response = await fetch(parsedUrl.href, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model || 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: JSON.stringify({ entries }) },
            ],
          }),
        });

        if (!response.ok) {
          throw new Error(`Provider HTTP ${response.status}`);
        }
        const json = await response.json();
        const contentStr = String(json?.choices?.[0]?.message?.content || '').trim();
        const parsed = JSON.parse(contentStr);
        return entriesArrayToMap(parsed.entries, expectedKeys);
      } catch (err) {
        throw new Error(
          `OpenAI-compatible translation error: ${redactSecrets(err?.message || String(err), config.apiKey)}`
        );
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Deterministic offline mock provider for automated tests (ZERO network calls).
 */
export function createMockTranslationProvider(options = {}) {
  const callLog = [];
  const failLangs = new Set(options.failLangs || []);
  const corruptTokenLangs = new Set(options.corruptTokenLangs || []);
  const injectXssLangs = new Set(options.injectXssLangs || []);

  const LANG_TAG = {
    en: '[EN]',
    fr: '[FR]',
    pt: '[PT-PT]',
  };

  return {
    name: 'mock',
    model: 'mock-offline-v1',
    callLog,
    async translateEntries({ sourceLang, targetLang, contentType, entries }) {
      callLog.push({ sourceLang, targetLang, contentType, entryCount: entries.length });

      if (failLangs.has(targetLang)) {
        throw new Error(`Simulated provider failure for target language "${targetLang}".`);
      }

      const tag = LANG_TAG[targetLang] || `[${targetLang.toUpperCase()}]`;
      const result = new Map();

      for (const { key, value } of entries) {
        if (injectXssLangs.has(targetLang) && key === 'body') {
          result.set(key, `${value}\n<script>alert('xss')</script>`);
          continue;
        }
        if (corruptTokenLangs.has(targetLang) && key === 'body') {
          result.set(key, String(value).replace(/@@PROT_0001@@/, 'CORRUPTED'));
          continue;
        }

        // Preserve Markdown headings/structure and all @@PROT_NNNN@@ tokens while marking human text translated
        if (key === 'body') {
          const translatedBody = String(value)
            .split('\n')
            .map((line) => {
              const trimmed = line.trim();
              if (!trimmed || /^@@PROT_\d{4}@@$/.test(trimmed) || /^\|[-\s:|]+\|$/.test(trimmed)) {
                return line;
              }
              const headingMatch = line.match(/^(#{1,6}\s+)(.*)$/);
              if (headingMatch) {
                return `${headingMatch[1]}${tag} ${headingMatch[2]}`;
              }
              const quoteMatch = line.match(/^(>\s+)(.*)$/);
              if (quoteMatch) {
                return `${quoteMatch[1]}${tag} ${quoteMatch[2]}`;
              }
              const listMatch = line.match(/^(\s*(?:[-*]|\d+\.)\s+)(.*)$/);
              if (listMatch) {
                return `${listMatch[1]}${tag} ${listMatch[2]}`;
              }
              return `${tag} ${line}`;
            })
            .join('\n');
          result.set(key, translatedBody);
        } else {
          result.set(key, `${tag} ${value}`);
        }
      }

      return result;
    },
  };
}

/**
 * Resolves the configured translation provider adapter.
 */
export function resolveTranslationProvider(config, customProvider = null) {
  if (customProvider && typeof customProvider.translateEntries === 'function') {
    return customProvider;
  }
  switch (config.provider) {
    case 'gemini':
      return createGeminiProvider(config);
    case 'openai-compatible':
      return createOpenAiCompatibleProvider(config);
    case 'mock':
      return createMockTranslationProvider();
    default:
      throw new Error(
        `Unsupported TRANSLATION_PROVIDER "${config.provider}". Supported providers: gemini, openai-compatible, mock.`
      );
  }
}
