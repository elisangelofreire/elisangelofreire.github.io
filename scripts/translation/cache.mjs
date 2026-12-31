/**
 * Phase 3.3 — Persistent Translation Cache
 *
 * Stores content-addressed SHA-256 translation entries in `.cache/translations-cache.json`
 * so unchanged sources make ZERO external API requests on subsequent builds.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function computeContentHash(canonicalObject) {
  const serialized = JSON.stringify(canonicalObject);
  return crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
}

export function buildCacheKey(contentType, contentId, targetLang) {
  return `${contentType}:${contentId}:${targetLang}`;
}

export function loadTranslationCache(cachePath) {
  try {
    if (!fs.existsSync(cachePath)) {
      return { version: 1, entries: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || typeof parsed.entries !== 'object') {
      return { version: 1, entries: {} };
    }
    return { version: parsed.version || 1, entries: parsed.entries };
  } catch {
    return { version: 1, entries: {} };
  }
}

export function saveTranslationCache(cachePath, cacheData) {
  const dir = path.dirname(cachePath);
  fs.mkdirSync(dir, { recursive: true });
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries: cacheData.entries || {},
  };
  fs.writeFileSync(cachePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}
