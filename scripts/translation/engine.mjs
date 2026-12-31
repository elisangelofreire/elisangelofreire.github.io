/**
 * Phase 3.3 — Automatic Multilingual Content Translation Engine
 *
 * Orchestrates optional build-time translation across:
 *   - content/articles/
 *   - content/projects/
 *   - content/labs/
 *
 * Core Guarantees:
 * - Disabled by default (`CONTENT_TRANSLATION_ENABLED=false`) — zero credentials required.
 * - Supports EN, FR (fr-FR), and PT (pt-PT) with ANY language as source.
 * - Stores generated translations as reusable sibling Markdown files (`<slug>.<lang>.md`).
 * - Maintains stable `contentId` across language versions and preserves existing URLs/cross-links.
 * - Caches translations by SHA-256 `sourceHash` so unchanged content triggers 0 API calls.
 * - NEVER overwrites manually authored or human-approved (`translationReviewed: true` / `translationState: approved`) files.
 * - Flags outdated translations whenever the original content changes after translation.
 * - Preserves code blocks, inline code, commands, logs, URLs, IPs, paths, CVEs, MITRE ATT&CK IDs, and acronyms.
 * - Treats provider output as untrusted input and validates before writing.
 * - Never translates drafts, private files, sensitive items, PDFs, or files with detected secrets.
 * - Preserves all manually translated JSON files (`src/data/projects.json`, `src/data/labs.json`) untouched.
 */

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import {
  CONTENT_STATUS,
  CONTENT_VISIBILITY,
  SUPPORTED_CONTENT_LANGS,
  TRANSLATION_STATE,
  getMissingTargetLanguages,
} from '../../src/config/content-schema.js';
import {
  ROOT_DIR,
  SLUG_REGEX,
  collectMarkdownFiles,
  parseSafeFrontmatter,
  sanitizeImageUrl,
  sanitizeLinkUrl,
} from '../lib/content-engine.mjs';
import {
  detectPrivacyWarnings,
  detectSensitiveSecrets,
  loadTranslationEngineConfig,
  redactSecrets,
} from './config.mjs';
import { createTechnicalProtector, validateUntrustedTranslatedText } from './protector.mjs';
import { buildCacheKey, computeContentHash, loadTranslationCache, saveTranslationCache } from './cache.mjs';
import { resolveTranslationProvider } from './providers.mjs';

const CONTENT_SECTIONS = [
  { type: 'articles', dirName: 'articles' },
  { type: 'projects', dirName: 'projects' },
  { type: 'labs', dirName: 'labs' },
];

const TRANSLATABLE_STRING_FIELDS = {
  articles: ['title', 'description'],
  projects: [
    'title',
    'description',
    'attribution',
    'executiveSummary',
    'problemStatement',
    'architecture',
    'implementation',
    'securityConsiderations',
    'challengesAndSolutions',
    'testing',
    'resultsAndEvidence',
    'lessonsLearned',
    'futureImprovements',
    'verificationNote',
  ],
  labs: [
    'title',
    'description',
    'difficulty',
    'estimatedDuration',
    'architecture',
    'configurationAndMethodology',
    'observationsAndFindings',
    'securityRecommendations',
    'evidence',
    'lessonsLearned',
  ],
};

const TRANSLATABLE_LIST_OR_STRING_FIELDS = {
  articles: [],
  projects: [
    'objectives',
    'executiveSummary',
    'problemStatement',
    'architecture',
    'implementation',
    'securityConsiderations',
    'challengesAndSolutions',
    'testing',
    'resultsAndEvidence',
    'lessonsLearned',
    'futureImprovements',
  ],
  labs: [
    'objectives',
    'architecture',
    'configurationAndMethodology',
    'observationsAndFindings',
    'securityRecommendations',
    'evidence',
    'lessonsLearned',
  ],
};

function isDocumentEligible(fm) {
  if (!fm || typeof fm !== 'object') return false;
  const status = String(fm.status || CONTENT_STATUS.DRAFT).trim().toLowerCase();
  const visibility = String(fm.visibility || CONTENT_VISIBILITY.PUBLIC).trim().toLowerCase();
  if (status !== CONTENT_STATUS.PUBLISHED) return false;
  if (visibility !== CONTENT_VISIBILITY.PUBLIC) return false;
  if (fm.containsSensitiveData === true) return false;
  if (fm.translate === false) return false;
  return true;
}

function resolveContentId(type, fm) {
  const explicit = String(fm.contentId || '').trim();
  if (explicit) return explicit;
  if (type === 'projects' && fm.projectId) return String(fm.projectId).trim().toLowerCase();
  if (type === 'labs' && fm.labId) return String(fm.labId).trim().toLowerCase();
  return String(fm.slug || '').trim().toLowerCase();
}

function resolveSlug(type, fm) {
  const raw = String(fm.slug || (type === 'projects' ? fm.projectId : type === 'labs' ? fm.labId : '') || '')
    .trim()
    .toLowerCase();
  return raw;
}

function isManuallyLockedTranslation(doc, sourceDoc) {
  const state = String(doc.frontmatter.translationState || '').trim().toLowerCase();
  if (doc.frontmatter.translationReviewed === true) return true;
  if (state === TRANSLATION_STATE.APPROVED) return true;
  if (state === '' || state === TRANSLATION_STATE.SOURCE) {
    // A target-language file without `translationState: generated` is treated as manually authored.
    return true;
  }
  const sourceApproved = Array.isArray(sourceDoc?.frontmatter?.approvedTranslations)
    ? sourceDoc.frontmatter.approvedTranslations.map((s) => String(s).toLowerCase())
    : [];
  if (sourceApproved.includes(doc.language)) return true;
  return false;
}

/**
 * Extracts all translatable human-readable entries from a Markdown document while leaving
 * technical metadata (IDs, slugs, code commands, URLs, MITRE IDs, skill IDs) untouched.
 */
export function extractTranslatableEntries(contentType, fm, body) {
  const entries = [];
  const listCapable = new Set(TRANSLATABLE_LIST_OR_STRING_FIELDS[contentType] || []);
  const fields = Array.from(
    new Set([...(TRANSLATABLE_STRING_FIELDS[contentType] || []), ...(TRANSLATABLE_LIST_OR_STRING_FIELDS[contentType] || [])])
  );

  for (const field of fields) {
    const val = fm[field];
    if (typeof val === 'string' && val.trim()) {
      entries.push({ key: `fm.${field}`, value: val.trim(), isMarkdown: false });
    } else if (Array.isArray(val) && listCapable.has(field)) {
      val.forEach((item, idx) => {
        if (typeof item === 'string' && item.trim()) {
          entries.push({ key: `fm.${field}[${idx}]`, value: item.trim(), isMarkdown: false });
        }
      });
    }
  }

  // Lab command titles & explanatory notes are translatable; command `code` is NEVER sent for translation
  if (contentType === 'labs' && Array.isArray(fm.commands)) {
    fm.commands.forEach((cmd, idx) => {
      if (cmd && typeof cmd === 'object') {
        if (typeof cmd.title === 'string' && cmd.title.trim()) {
          entries.push({ key: `fm.commands[${idx}].title`, value: cmd.title.trim(), isMarkdown: false });
        }
        if (typeof cmd.note === 'string' && cmd.note.trim()) {
          entries.push({ key: `fm.commands[${idx}].note`, value: cmd.note.trim(), isMarkdown: false });
        }
      }
    });
  }

  // Lab screenshot alt text & captions are translatable; `src` path is NEVER modified
  if (contentType === 'labs' && Array.isArray(fm.screenshots)) {
    fm.screenshots.forEach((shot, idx) => {
      if (shot && typeof shot === 'object') {
        if (typeof shot.alt === 'string' && shot.alt.trim()) {
          entries.push({ key: `fm.screenshots[${idx}].alt`, value: shot.alt.trim(), isMarkdown: false });
        }
        if (typeof shot.caption === 'string' && shot.caption.trim()) {
          entries.push({ key: `fm.screenshots[${idx}].caption`, value: shot.caption.trim(), isMarkdown: false });
        }
      }
    });
  }

  // External reference labels (URLs preserved verbatim)
  if (Array.isArray(fm.references)) {
    fm.references.forEach((ref, idx) => {
      if (ref && typeof ref === 'object') {
        const label = String(ref.title || ref.label || '').trim();
        if (label) {
          entries.push({ key: `fm.references[${idx}].title`, value: label, isMarkdown: false });
        }
      }
    });
  }

  const trimmedBody = String(body || '').trim();
  if (trimmedBody) {
    entries.push({ key: 'body', value: trimmedBody, isMarkdown: true });
  }

  return entries;
}

/**
 * Rebuilds target YAML frontmatter and Markdown body from translated key/value entries,
 * preserving all non-translatable metadata verbatim and recording translation provenance.
 */
function cloneFrontmatterCleanly(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneFrontmatterCleanly(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = cloneFrontmatterCleanly(v);
      }
    }
    return out;
  }
  return value;
}

function assembleTranslatedDocument({
  contentType,
  sourceDoc,
  targetLang,
  sourceHash,
  translatedMap,
  providerName,
  modelName,
}) {
  const nextFm = cloneFrontmatterCleanly(sourceDoc.frontmatter);

  // Normalize stable multilingual identifiers & provenance
  nextFm.contentId = sourceDoc.contentId;
  nextFm.slug = sourceDoc.slug;
  nextFm.language = targetLang;
  nextFm.sourceLang = sourceDoc.language;
  nextFm.sourceHash = sourceHash;
  nextFm.translationState = TRANSLATION_STATE.GENERATED;
  nextFm.translationReviewed = false;
  nextFm.translationProvider = providerName;
  nextFm.translationModel = modelName;
  nextFm.translatedAt = new Date().toISOString().slice(0, 10);
  delete nextFm.approvedTranslations;

  const listCapable = new Set(TRANSLATABLE_LIST_OR_STRING_FIELDS[contentType] || []);
  const fields = Array.from(
    new Set([...(TRANSLATABLE_STRING_FIELDS[contentType] || []), ...(TRANSLATABLE_LIST_OR_STRING_FIELDS[contentType] || [])])
  );

  for (const field of fields) {
    const val = nextFm[field];
    if (typeof val === 'string' && translatedMap.has(`fm.${field}`)) {
      nextFm[field] = translatedMap.get(`fm.${field}`);
    } else if (Array.isArray(val) && listCapable.has(field)) {
      nextFm[field] = val.map((item, idx) =>
        translatedMap.has(`fm.${field}[${idx}]`) ? translatedMap.get(`fm.${field}[${idx}]`) : item
      );
    }
  }

  if (contentType === 'labs' && Array.isArray(nextFm.commands)) {
    nextFm.commands = nextFm.commands.map((cmd, idx) => {
      if (!cmd || typeof cmd !== 'object') return cmd;
      return {
        ...cmd,
        ...(translatedMap.has(`fm.commands[${idx}].title`) ? { title: translatedMap.get(`fm.commands[${idx}].title`) } : {}),
        ...(translatedMap.has(`fm.commands[${idx}].note`) ? { note: translatedMap.get(`fm.commands[${idx}].note`) } : {}),
      };
    });
  }

  if (contentType === 'labs' && Array.isArray(nextFm.screenshots)) {
    nextFm.screenshots = nextFm.screenshots.map((shot, idx) => {
      if (!shot || typeof shot !== 'object') return shot;
      return {
        ...shot,
        ...(translatedMap.has(`fm.screenshots[${idx}].alt`) ? { alt: translatedMap.get(`fm.screenshots[${idx}].alt`) } : {}),
        ...(translatedMap.has(`fm.screenshots[${idx}].caption`)
          ? { caption: translatedMap.get(`fm.screenshots[${idx}].caption`) }
          : {}),
      };
    });
  }

  if (Array.isArray(nextFm.references)) {
    nextFm.references = nextFm.references.map((ref, idx) => {
      if (!ref || typeof ref !== 'object') return ref;
      if (!translatedMap.has(`fm.references[${idx}].title`)) return ref;
      const updated = { ...ref };
      if ('label' in updated && !('title' in updated)) {
        updated.label = translatedMap.get(`fm.references[${idx}].title`);
      } else {
        updated.title = translatedMap.get(`fm.references[${idx}].title`);
      }
      return updated;
    });
  }

  const nextBody = translatedMap.has('body') ? translatedMap.get('body') : sourceDoc.content.trim();
  return { frontmatter: nextFm, body: nextBody };
}

/**
 * Scans all content directories (`articles`, `projects`, `labs`) and groups published
 * Markdown files by `(contentType, contentId)`.
 */
export function scanContentGroups(rootDir = ROOT_DIR) {
  const groups = new Map();
  const skipped = [];
  const validationErrors = [];

  for (const section of CONTENT_SECTIONS) {
    const dirPath = path.resolve(rootDir, 'content', section.dirName);
    const files = collectMarkdownFiles(dirPath);

    for (const filePath of files) {
      let parsed;
      try {
        parsed = parseSafeFrontmatter(filePath);
      } catch (err) {
        validationErrors.push({ file: path.relative(rootDir, filePath), error: err.message });
        continue;
      }

      const fm = parsed.data || {};
      if (!isDocumentEligible(fm)) {
        skipped.push({
          file: parsed.relPath,
          reason:
            fm.containsSensitiveData === true
              ? 'sensitive-data'
              : String(fm.visibility || 'public').toLowerCase() !== 'public'
                ? 'private'
                : fm.translate === false
                  ? 'translate-disabled'
                  : 'not-published',
        });
        continue;
      }

      const language = String(fm.language || fm.sourceLang || '').trim().toLowerCase();
      const slug = resolveSlug(section.type, fm);
      const contentId = resolveContentId(section.type, fm);

      if (!SUPPORTED_CONTENT_LANGS.includes(language)) {
        validationErrors.push({ file: parsed.relPath, error: `Unsupported language "${language}".` });
        continue;
      }
      if (!slug || !SLUG_REGEX.test(slug)) {
        validationErrors.push({ file: parsed.relPath, error: `Invalid slug "${slug}".` });
        continue;
      }

      const combinedText = `${JSON.stringify(fm)}\n${parsed.content}`;
      const secretHits = detectSensitiveSecrets(combinedText);
      const privacyWarnings = detectPrivacyWarnings(combinedText);
      const doc = {
        contentType: section.type,
        contentId,
        slug,
        language,
        filePath,
        relPath: parsed.relPath,
        frontmatter: fm,
        content: parsed.content,
        secretHits,
        privacyWarnings,
        translationState: String(fm.translationState || '').trim().toLowerCase(),
      };

      const groupKey = `${section.type}:${contentId}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          contentType: section.type,
          contentId,
          slug,
          docsByLang: new Map(),
        });
      }
      const group = groups.get(groupKey);
      if (group.docsByLang.has(language)) {
        validationErrors.push({
          file: parsed.relPath,
          error: `Duplicate language "${language}" for ${groupKey}.`,
        });
        continue;
      }
      group.docsByLang.set(language, doc);
    }
  }

  // Identify canonical source document per group
  const resolvedGroups = [];
  for (const group of groups.values()) {
    const allDocs = Array.from(group.docsByLang.values());
    // Source doc: explicit `translationState: source` OR non-generated file; tie-break by 'en' then alphabetical
    const nonGenerated = allDocs.filter(
      (d) => d.translationState !== TRANSLATION_STATE.GENERATED && d.translationState !== TRANSLATION_STATE.APPROVED
    );
    const candidates = nonGenerated.length > 0 ? nonGenerated : allDocs;
    candidates.sort((a, b) => {
      if (a.translationState === TRANSLATION_STATE.SOURCE && b.translationState !== TRANSLATION_STATE.SOURCE) return -1;
      if (b.translationState === TRANSLATION_STATE.SOURCE && a.translationState !== TRANSLATION_STATE.SOURCE) return 1;
      if (a.language === 'en' && b.language !== 'en') return -1;
      if (b.language === 'en' && a.language !== 'en') return 1;
      return a.language.localeCompare(b.language);
    });
    const sourceDoc = candidates[0];
    const sourceEntries = extractTranslatableEntries(group.contentType, sourceDoc.frontmatter, sourceDoc.content);
    const sourceHash = computeContentHash({
      contentType: group.contentType,
      contentId: group.contentId,
      sourceLang: sourceDoc.language,
      entries: sourceEntries,
    });
    const estimatedChars = sourceEntries.reduce((sum, e) => sum + e.value.length, 0);

    resolvedGroups.push({
      ...group,
      sourceDoc,
      sourceEntries,
      sourceHash,
      estimatedChars,
    });
  }

  return { groups: resolvedGroups, skipped, validationErrors };
}

/**
 * Computes the translation plan across all eligible published Markdown groups:
 * missing targets, stale generated targets, outdated manual/approved targets, cache hits, and secret blocks.
 */
export function buildTranslationPlan({ rootDir = ROOT_DIR, env = process.env } = {}) {
  const config = loadTranslationEngineConfig(env, rootDir);
  const cache = loadTranslationCache(config.cachePath);
  const { groups, skipped, validationErrors } = scanContentGroups(rootDir);

  const actions = [];
  const outdated = [];
  const locked = [];
  const blockedSecrets = [];
  const privacyWarnings = [];

  for (const group of groups) {
    const { sourceDoc, sourceHash, estimatedChars } = group;

    if (sourceDoc.secretHits.length > 0) {
      blockedSecrets.push({
        file: sourceDoc.relPath,
        contentId: group.contentId,
        reasons: sourceDoc.secretHits,
      });
      continue;
    }

    if (Array.isArray(sourceDoc.privacyWarnings) && sourceDoc.privacyWarnings.length > 0) {
      privacyWarnings.push({
        file: sourceDoc.relPath,
        contentId: group.contentId,
        categories: sourceDoc.privacyWarnings,
      });
    }

    const targetLangs = getMissingTargetLanguages(sourceDoc.language);
    for (const targetLang of targetLangs) {
      const existing = group.docsByLang.get(targetLang) || null;
      const cacheKey = buildCacheKey(group.contentType, group.contentId, targetLang);
      const cachedEntry = cache.entries[cacheKey] || null;

      if (existing) {
        const isLocked = isManuallyLockedTranslation(existing, sourceDoc);
        const existingSourceHash = String(existing.frontmatter.sourceHash || '').trim();
        const isOutdated = Boolean(existingSourceHash && existingSourceHash !== sourceHash);

        if (isLocked) {
          locked.push({
            contentType: group.contentType,
            contentId: group.contentId,
            targetLang,
            file: existing.relPath,
            outdated: isOutdated,
          });
          if (isOutdated) {
            outdated.push({
              contentType: group.contentType,
              contentId: group.contentId,
              targetLang,
              file: existing.relPath,
              locked: true,
              reason: 'source-changed-after-manual-review',
            });
          }
          continue;
        }

        // Generated & unapproved file: check if up to date
        if (existingSourceHash === sourceHash) {
          continue;
        }

        outdated.push({
          contentType: group.contentType,
          contentId: group.contentId,
          targetLang,
          file: existing.relPath,
          locked: false,
          reason: 'source-changed-generated-stale',
        });
      }

      const isCacheHit = Boolean(cachedEntry && cachedEntry.sourceHash === sourceHash && cachedEntry.translatedMap);
      actions.push({
        contentType: group.contentType,
        contentId: group.contentId,
        slug: group.slug,
        sourceLang: sourceDoc.language,
        targetLang,
        sourceFile: sourceDoc.relPath,
        targetFile: path.join(path.dirname(sourceDoc.filePath), `${group.slug}.${targetLang}.md`),
        sourceHash,
        estimatedChars,
        cacheHit: isCacheHit,
        group,
        cachedEntry,
      });
    }
  }

  const estimatedApiRequests = actions.filter((a) => !a.cacheHit).length;
  const estimatedApiChars = actions.filter((a) => !a.cacheHit).reduce((sum, a) => sum + a.estimatedChars, 0);

  return {
    config,
    cache,
    groups,
    skipped,
    validationErrors,
    actions,
    outdated,
    locked,
    blockedSecrets,
    privacyWarnings,
    summary: {
      eligibleGroups: groups.length,
      skippedFiles: skipped.length,
      pendingTranslations: actions.length,
      cacheHits: actions.filter((a) => a.cacheHit).length,
      estimatedApiRequests,
      estimatedApiChars,
      outdatedCount: outdated.length,
      lockedCount: locked.length,
      blockedSecretCount: blockedSecrets.length,
      privacyWarningCount: privacyWarnings.length,
      validationErrorCount: validationErrors.length,
    },
  };
}

/**
 * Executes missing/stale translations (strictly when enabled OR when a custom test provider is supplied).
 * Respects request & character limits, caching, technical preservation, untrusted output validation,
 * manual review locks, and graceful fallback to the original language on any failure.
 */
export async function runTranslationWorkflow({
  rootDir = ROOT_DIR,
  env = process.env,
  dryRun = false,
  customProvider = null,
} = {}) {
  const plan = buildTranslationPlan({ rootDir, env });
  const { config, cache } = plan;

  if (config.leakedViteSecretKeys.length > 0) {
    throw new Error(
      `Security error: secret-like VITE_* environment variable(s) detected (${config.leakedViteSecretKeys.join(', ')}). Never prefix secrets with VITE_.`
    );
  }

  if (dryRun) {
    return {
      mode: /** @type {'dry-run'} */ ('dry-run'),
      enabled: config.enabled,
      provider: config.provider,
      model: config.model,
      ...plan.summary,
      actions: plan.actions.map((a) => ({
        contentType: a.contentType,
        contentId: a.contentId,
        sourceLang: a.sourceLang,
        targetLang: a.targetLang,
        cacheHit: a.cacheHit,
        estimatedChars: a.estimatedChars,
      })),
      outdated: plan.outdated,
      locked: plan.locked,
      blockedSecrets: plan.blockedSecrets,
      privacyWarnings: plan.privacyWarnings,
      fallbacks: [],
      writtenFiles: [],
    };
  }

  if (!config.enabled) {
    return {
      mode: /** @type {'disabled'} */ ('disabled'),
      enabled: false,
      message: 'Automatic translation is disabled (CONTENT_TRANSLATION_ENABLED=false). No external requests were made.',
      ...plan.summary,
      writtenFiles: [],
      fallbacks: [],
    };
  }

  const provider = resolveTranslationProvider(config, customProvider);
  if (provider.name !== 'mock' && plan.actions.some((a) => !a.cacheHit)) {
    console.warn(
      `[translate:privacy] Outbound translation enabled via "${provider.name}". Only published public Markdown text is transmitted; drafts, private files, and detected secrets are excluded.`
    );
    for (const warning of plan.privacyWarnings) {
      console.warn(
        `[translate:privacy] Review recommended before external transmission (${warning.file}): ${warning.categories.join(', ')}.`
      );
    }
  }
  const writtenFiles = [];
  const fallbacks = [];
  let apiRequestsUsed = 0;
  let apiCharsUsed = 0;
  let cacheDirty = false;

  for (const action of plan.actions) {
    const { group, targetLang, sourceHash, targetFile, estimatedChars, cacheHit, cachedEntry } = action;
    const targetRel = path.relative(rootDir, targetFile).replace(/\\/g, '/');

    // Enforce strict confinement inside content/<section>/
    const sectionRoot = path.resolve(rootDir, 'content', action.contentType);
    const resolvedTarget = path.resolve(targetFile);
    if (!resolvedTarget.startsWith(sectionRoot + path.sep)) {
      fallbacks.push({
        contentId: action.contentId,
        targetLang,
        fallbackLang: action.sourceLang,
        reason: 'Path confinement check failed for target file.',
      });
      continue;
    }

    // Re-check manual lock right before writing (defense in depth)
    if (fs.existsSync(resolvedTarget)) {
      try {
        const existingOnDisk = parseSafeFrontmatter(resolvedTarget);
        const existingDoc = {
          language: targetLang,
          frontmatter: existingOnDisk.data || {},
        };
        if (isManuallyLockedTranslation(existingDoc, group.sourceDoc)) {
          continue;
        }
      } catch {
        // Proceed to fallback below if unreadable
      }
    }

    let translatedMap;
    let usedProviderName = provider.name;
    let usedModelName = provider.model || config.model || '';

    if (cacheHit && cachedEntry) {
      translatedMap = new Map(Object.entries(cachedEntry.translatedMap));
      usedProviderName = cachedEntry.provider || usedProviderName;
      usedModelName = cachedEntry.model || usedModelName;
    } else {
      // Cost-control guardrails
      if (estimatedChars > config.limits.maxCharsPerItem) {
        fallbacks.push({
          contentId: action.contentId,
          targetLang,
          fallbackLang: action.sourceLang,
          reason: `Item exceeds TRANSLATION_MAX_CHARS_PER_ITEM (${estimatedChars} > ${config.limits.maxCharsPerItem}).`,
        });
        continue;
      }
      if (apiRequestsUsed + 1 > config.limits.maxRequestsPerRun) {
        fallbacks.push({
          contentId: action.contentId,
          targetLang,
          fallbackLang: action.sourceLang,
          reason: `Reached TRANSLATION_MAX_REQUESTS_PER_RUN limit (${config.limits.maxRequestsPerRun}).`,
        });
        continue;
      }
      if (apiCharsUsed + estimatedChars > config.limits.maxCharsPerRun) {
        fallbacks.push({
          contentId: action.contentId,
          targetLang,
          fallbackLang: action.sourceLang,
          reason: `Reached TRANSLATION_MAX_CHARS_PER_RUN limit (${config.limits.maxCharsPerRun}).`,
        });
        continue;
      }

      try {
        // 1. Mask all protected technical tokens before leaving local machine
        const protector = createTechnicalProtector();
        const maskedEntries = group.sourceEntries.map((entry) => ({
          key: entry.key,
          value: protector.maskText(entry.value, { isMarkdown: entry.isMarkdown }),
          isMarkdown: entry.isMarkdown,
        }));

        apiRequestsUsed += 1;
        apiCharsUsed += estimatedChars;

        // 2. Call provider adapter with masked entries
        const rawTranslatedMap = await provider.translateEntries({
          sourceLang: action.sourceLang,
          targetLang,
          contentType: action.contentType,
          entries: maskedEntries.map(({ key, value }) => ({ key, value })),
        });

        // 3. Restore protected tokens & verify zero drops/mutations + validate untrusted output
        translatedMap = new Map();
        for (const entry of maskedEntries) {
          const providerText = rawTranslatedMap.get(entry.key);
          const restored = protector.restoreAndVerify(entry.value, providerText, entry.key);
          validateUntrustedTranslatedText(restored, entry.key);
          translatedMap.set(entry.key, restored);
        }

        // 4. Persist to cache so future builds skip API calls
        const cacheKey = buildCacheKey(action.contentType, action.contentId, targetLang);
        cache.entries[cacheKey] = {
          sourceHash,
          sourceLang: action.sourceLang,
          targetLang,
          provider: usedProviderName,
          model: usedModelName,
          translatedAt: new Date().toISOString(),
          translatedMap: Object.fromEntries(translatedMap.entries()),
        };
        cacheDirty = true;
      } catch (err) {
        // Graceful fallback: never write broken/unsafe translation; fall back to original language
        fallbacks.push({
          contentId: action.contentId,
          targetLang,
          fallbackLang: action.sourceLang,
          reason: redactSecrets(err?.message || String(err), config.apiKey),
        });
        continue;
      }
    }

    // 5. Assemble reusable Markdown file and re-parse with safe parser before finalizing
    const assembled = assembleTranslatedDocument({
      contentType: action.contentType,
      sourceDoc: group.sourceDoc,
      targetLang,
      sourceHash,
      translatedMap,
      providerName: usedProviderName,
      modelName: usedModelName,
    });

    const markdownText = matter.stringify(`${assembled.body.trim()}\n`, assembled.frontmatter);
    fs.mkdirSync(path.dirname(resolvedTarget), { recursive: true });
    fs.writeFileSync(resolvedTarget, markdownText, 'utf8');
    writtenFiles.push(targetRel);
  }

  if (cacheDirty) {
    saveTranslationCache(config.cachePath, cache);
  }

  return {
    mode: /** @type {'run'} */ ('run'),
    enabled: true,
    provider: provider.name,
    model: provider.model || config.model || '',
    ...plan.summary,
    apiRequestsUsed,
    apiCharsUsed,
    writtenFiles,
    fallbacks,
    outdated: plan.outdated,
    locked: plan.locked,
    blockedSecrets: plan.blockedSecrets,
  };
}

/**
 * Validates multilingual Markdown and JSON content integrity across the repository.
 */
export function validateMultilingualContent({ rootDir = ROOT_DIR, env = process.env } = {}) {
  const plan = buildTranslationPlan({ rootDir, env });
  const errors = [...plan.validationErrors];
  const warnings = [];

  if (plan.config.leakedViteSecretKeys.length > 0) {
    errors.push({
      file: '.env',
      error: `Forbidden VITE_* secret variable(s) found: ${plan.config.leakedViteSecretKeys.join(', ')}.`,
    });
  }

  for (const blocked of plan.blockedSecrets) {
    errors.push({
      file: blocked.file,
      error: `Potential secret/credential pattern detected (${blocked.reasons.join(', ')}). Remove sensitive data before publishing or translating.`,
    });
  }

  for (const group of plan.groups) {
    for (const [lang, doc] of group.docsByLang.entries()) {
      const fm = doc.frontmatter;
      if (fm.coverImage && !sanitizeImageUrl(String(fm.coverImage), '../../../')) {
        errors.push({ file: doc.relPath, error: `Unsafe coverImage "${fm.coverImage}".` });
      }
      if (Array.isArray(fm.references)) {
        for (const ref of fm.references) {
          if (ref?.url && !sanitizeLinkUrl(String(ref.url))) {
            errors.push({ file: doc.relPath, error: `Unsafe reference URL "${ref.url}".` });
          }
        }
      }
      if (Array.isArray(fm.screenshots)) {
        for (const shot of fm.screenshots) {
          if (shot?.src && !sanitizeImageUrl(String(shot.src), '../../../')) {
            errors.push({ file: doc.relPath, error: `Unsafe screenshot path "${shot.src}".` });
          }
        }
      }
      try {
        validateUntrustedTranslatedText(doc.content, `${doc.relPath} (${lang})`);
      } catch (err) {
        errors.push({ file: doc.relPath, error: err.message });
      }
    }
  }

  for (const item of plan.outdated) {
    warnings.push({
      file: item.file,
      warning: `Outdated ${item.targetLang} translation for ${item.contentType}/${item.contentId} (${item.reason}).`,
    });
  }

  // Verify existing manually translated JSON files retain EN/FR/PT keys
  for (const jsonRel of ['src/data/projects.json', 'src/data/labs.json']) {
    const full = path.resolve(rootDir, jsonRel);
    const data = JSON.parse(fs.readFileSync(full, 'utf8'));
    const list = jsonRel.includes('projects') ? data.projects || [] : data.labs || [];
    for (const entry of list) {
      if (entry.published !== true) continue;
      const titleObj = entry.displayName || entry.title || {};
      for (const lang of SUPPORTED_CONTENT_LANGS) {
        if (!titleObj[lang]) {
          errors.push({ file: jsonRel, error: `Published item "${entry.id}" is missing "${lang}" title.` });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: plan.summary,
  };
}
