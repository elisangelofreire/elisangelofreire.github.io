/**
 * Shared publishing paths, loaded catalog datasets, and content validation/normalization helpers.
 */

import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_STATUS, CONTENT_VISIBILITY, SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';
import {
  ROOT_DIR,
  SLUG_REGEX,
  pickLocale,
  sanitizeLinkUrl,
  sanitizeImageUrl,
} from '../lib/content-engine.mjs';

export const ARTICLES_CONTENT_DIR = path.resolve(ROOT_DIR, 'content', 'articles');
export const PROJECTS_CONTENT_DIR = path.resolve(ROOT_DIR, 'content', 'projects');
export const LABS_CONTENT_DIR = path.resolve(ROOT_DIR, 'content', 'labs');
export const GENERATED_DATA_DIR = path.resolve(ROOT_DIR, 'src', 'data', 'generated');
export const STATIC_DIR = path.resolve(ROOT_DIR, 'static');
export const STATIC_RSS_DIR = path.resolve(STATIC_DIR, 'rss');

export const ARTICLES_MANIFEST_PATH = path.resolve(GENERATED_DATA_DIR, 'articles-manifest.json');
export const PROJECTS_MANIFEST_PATH = path.resolve(GENERATED_DATA_DIR, 'projects-manifest.json');
export const LABS_MANIFEST_PATH = path.resolve(GENERATED_DATA_DIR, 'labs-manifest.json');

export const articlesMeta = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'data', 'articles.json'), 'utf8'));
export const projectsData = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'data', 'projects.json'), 'utf8'));
export const labsData = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'data', 'labs.json'), 'utf8'));
export const skillsData = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'data', 'skills.json'), 'utf8'));

export const ALLOWED_ARTICLE_CATEGORIES = new Set(articlesMeta.categories || []);
export const ALLOWED_PROJECT_CATEGORIES = new Set(projectsData.categories || []);
export const ALLOWED_LAB_CATEGORIES = new Set(labsData.categories || []);

/**
 * Resolve a skill ID from `skills.json` into its localized display label,
 * falling back to the raw string if no catalog match exists.
 * @param {string} skillIdOrLabel
 * @param {string} lang
 * @returns {string}
 */
export function resolveSkillLabel(skillIdOrLabel, lang) {
  for (const cat of skillsData.categories || []) {
    const match = (cat.skills || []).find((s) => s.id === skillIdOrLabel);
    if (match) return pickLocale(match.name, lang);
  }
  return skillIdOrLabel;
}

/**
 * Return all verified skill IDs in `skills.json` that reference `evidenceId`.
 * @param {string} evidenceId
 * @returns {string[]}
 */
export function findVerifiedSkillsForEvidenceId(evidenceId) {
  const matched = [];
  for (const cat of skillsData.categories || []) {
    for (const skill of cat.skills || []) {
      if (Array.isArray(skill.evidence) && skill.evidence.includes(evidenceId)) {
        matched.push(skill.id);
      }
    }
  }
  return matched;
}

/**
 * Validate and normalize a lowercase kebab-case slug.
 * @param {unknown} rawSlug
 * @param {string} filePath
 * @returns {string}
 */
export function normalizeSlug(rawSlug, filePath) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!slug || slug.length < 2 || slug.length > 96 || !SLUG_REGEX.test(slug)) {
    throw new Error(`Invalid "slug" ("${slug}") in ${filePath}. Must be lowercase kebab-case [a-z0-9-].`);
  }
  return slug;
}

/**
 * Normalize and validate screenshot image entries for laboratory evidence sections.
 * @param {unknown} rawList
 * @param {string} filePath
 * @returns {Array<{ src: string, alt: string, caption: string }>}
 */
export function normalizeScreenshots(rawList, filePath) {
  if (!Array.isArray(rawList)) return [];
  /** @type {Array<{ src: string, alt: string, caption: string }>} */
  const result = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const rawSrc = String(entry.src || entry.image || '').trim();
    if (!rawSrc) continue;
    const safeSrc = sanitizeImageUrl(rawSrc, '../../../');
    if (!safeSrc) {
      throw new Error(`Unsafe screenshot path "${rawSrc}" in ${filePath}. Use https:// or a safe relative image path (no .pdf or ..).`);
    }
    result.push({
      src: safeSrc,
      alt: String(entry.alt || entry.caption || 'Evidence screenshot').trim(),
      caption: String(entry.caption || '').trim(),
    });
  }
  return result;
}

/**
 * Normalize command/code block metadata arrays for laboratory detail pages.
 * @param {unknown} rawList
 * @returns {Array<{ title: string, language: string, code: string, note: string }>}
 */
export function normalizeCommands(rawList) {
  if (!Array.isArray(rawList)) return [];
  /** @type {Array<{ title: string, language: string, code: string, note: string }>} */
  const result = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const code = String(entry.code || entry.command || '').trim();
    if (!code) continue;
    result.push({
      title: String(entry.title || entry.label || '').trim(),
      language: String(entry.language || entry.lang || 'bash').trim(),
      code,
      note: String(entry.note || entry.description || '').trim(),
    });
  }
  return result;
}

/**
 * Normalize and validate MITRE ATT&CK reference rows.
 * @param {unknown} rawList
 * @param {string} filePath
 * @returns {Array<{ id: string, name: string, tactic: string, url: string }>}
 */
export function normalizeMitreReferences(rawList, filePath) {
  if (!Array.isArray(rawList)) return [];
  /** @type {Array<{ id: string, name: string, tactic: string, url: string }>} */
  const result = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const id = String(entry.id || entry.techniqueId || '').trim();
    const name = String(entry.name || entry.technique || '').trim();
    const tactic = String(entry.tactic || '').trim();
    const rawUrl = String(entry.url || '').trim();
    const safeUrl = rawUrl ? sanitizeLinkUrl(rawUrl) : '';
    if (rawUrl && !safeUrl) {
      throw new Error(`Unsafe MITRE ATT&CK URL "${rawUrl}" in ${filePath}.`);
    }
    if (!id && !name) continue;
    result.push({ id, name, tactic, url: safeUrl });
  }
  return result;
}

/**
 * Normalize a frontmatter field that may be either a string or a list of strings.
 * @param {unknown} value
 * @returns {string | string[]}
 */
export function normalizeStringOrList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  const str = String(value ?? '').trim();
  return str || '';
}

/**
 * Enforce publishing eligibility rules: must be published, public, and free of sensitive data.
 * @param {Record<string, any>} fm
 * @returns {boolean}
 */
export function isPublicPublishedMarkdown(fm) {
  const status = String(fm.status || CONTENT_STATUS.DRAFT).trim().toLowerCase();
  const visibility = String(fm.visibility || CONTENT_VISIBILITY.PUBLIC).trim().toLowerCase();
  if (status !== CONTENT_STATUS.PUBLISHED) return false;
  if (visibility !== CONTENT_VISIBILITY.PUBLIC) return false;
  if (fm.containsSensitiveData === true) return false;
  return true;
}

/**
 * Group available language codes for each unique slug.
 * @param {Array<{ slug: string, language: string }>} items
 * @returns {Map<string, string[]>}
 */
export function groupLangsBySlug(items) {
  /** @type {Map<string, string[]>} */
  const map = new Map();
  for (const item of items) {
    let langs = map.get(item.slug);
    if (!langs) {
      langs = [];
      map.set(item.slug, langs);
    }
    if (!langs.includes(item.language)) {
      langs.push(item.language);
    }
  }
  return map;
}

/**
 * Build previous/next pager entries per language for an ordered list of content items.
 * @param {Array<{ slug: string, language: string, title: string, urlPath: string }>} items
 * @returns {Map<string, { prev: { title: string, href: string } | null, next: { title: string, href: string } | null }>}
 */
export function buildPrevNextForList(items) {
  /** @type {Map<string, { prev: { title: string, href: string } | null, next: { title: string, href: string } | null }>} */
  const pagerMap = new Map();
  for (const lang of SUPPORTED_CONTENT_LANGS) {
    const langItems = items.filter((it) => it.language === lang);
    for (let i = 0; i < langItems.length; i += 1) {
      const current = langItems[i];
      const prev = i > 0 ? { title: langItems[i - 1].title, href: `../../../${langItems[i - 1].urlPath}` } : null;
      const next =
        i < langItems.length - 1 ? { title: langItems[i + 1].title, href: `../../../${langItems[i + 1].urlPath}` } : null;
      pagerMap.set(`${lang}/${current.slug}`, { prev, next });
    }
  }
  return pagerMap;
}
