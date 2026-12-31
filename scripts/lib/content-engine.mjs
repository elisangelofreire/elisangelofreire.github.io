/**
 * Shared Static Content Publishing Engine Utilities (Phases 3.1 & 3.2)
 *
 * Centralizes:
 * - HTML escaping, strict URL/image sanitization, date/slug validation
 * - Safe Markdown rendering via `markdown-it` (`html: false`) + `gray-matter` (JS frontmatter disabled)
 * - Unified responsive standalone page shell (Imperial Purple & Antique Gold, strict CSP, dark mode,
 *   breadcrumbs, share modal, accessible copy-code blocks, and localized metadata/hreflang)
 * - Safe directory cleanup so deleted or unpublished items leave zero stale HTML
 */

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import {
  SITE_CONFIG,
  buildAbsoluteSiteUrl,
  buildHreflangAlternates,
  resolveProductionSiteUrl,
} from '../../src/config/site.config.js';
import { SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';
import {
  renderJsonLdTag,
  renderRssAutodiscoveryLinks,
  resolveSocialImage,
} from './seo-engine.mjs';

export const ROOT_DIR = process.cwd();
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const IGNORED_DIR_NAMES = new Set(['drafts', 'private', 'node_modules']);

export const I18N_DICTS = {
  en: JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'i18n', 'en.json'), 'utf8')),
  fr: JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'i18n', 'fr.json'), 'utf8')),
  pt: JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'src', 'i18n', 'pt.json'), 'utf8')),
};

export const CODE_UI_COPY = {
  en: {
    codeBlockLabel: 'Code',
    copyCode: 'Copy code',
    scrollableCode: 'Scrollable code block',
    scrollableTable: 'Scrollable data table',
    opensInNewTab: 'opens in a new tab',
  },
  fr: {
    codeBlockLabel: 'Code',
    copyCode: 'Copier le code',
    scrollableCode: 'Bloc de code défilable',
    scrollableTable: 'Tableau de données défilable',
    opensInNewTab: 'ouvre un nouvel onglet',
  },
  pt: {
    codeBlockLabel: 'Código',
    copyCode: 'Copiar código',
    scrollableCode: 'Bloco de código com deslocação',
    scrollableTable: 'Tabela de dados com deslocação',
    opensInNewTab: 'abre num novo separador',
  },
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getByPath(obj, dotted) {
  return dotted.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
}

export function pickLocale(value, lang) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  if (Array.isArray(value)) return value;
  return value[lang] || value.en || Object.values(value)[0] || '';
}

export function slugifyHeading(text) {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return normalized || 'section';
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'completed':
      return 'status-badge status-badge--completed';
    case 'in-progress':
      return 'status-badge status-badge--progress';
    case 'maintaining':
      return 'status-badge status-badge--maintaining';
    case 'planned':
      return 'status-badge status-badge--planned';
    case 'archived':
      return 'status-badge status-badge--archived';
    case 'unverified':
    default:
      return 'status-badge status-badge--unverified';
  }
}

/**
 * Validates external link URLs strictly (https:, http:, mailto:, or internal fragment #anchor).
 * Rejects javascript:, data:, vbscript:, protocol-relative //, and malformed URLs.
 */
export function sanitizeLinkUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//')) return '';
  if (trimmed.startsWith('#')) {
    return /^#[a-zA-Z0-9_-]+$/.test(trimmed) ? trimmed : '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Validates cover/inline image URLs:
 * - Strict https: external URLs, OR
 * - Safe relative local image paths inside the site (no `..`, no protocol injection,
 *   allowed image extension only, never .pdf).
 */
export function sanitizeImageUrl(rawUrl, depthPrefix = '../../../') {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//')) return '';

  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' ? parsed.href : '';
    } catch {
      return '';
    }
  }

  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) || trimmed.includes('..')) {
    return '';
  }

  const normalized = trimmed.replace(/^\/+/, '').replace(/^\.\//, '');
  if (!/\.(webp|png|jpe?g|avif|svg)$/i.test(normalized)) {
    return '';
  }
  return `${depthPrefix}${normalized}`;
}

const IMAGE_DIMENSIONS_CACHE = new Map();

/**
 * Parses intrinsic pixel dimensions from local PNG, JPEG, WebP, or SVG files under `static/`.
 * Strictly confined inside `static/` to prevent path traversal.
 * Returns `{ width, height }` or `null` when dimensions cannot be determined safely.
 */
export function readLocalImageDimensions(imageSrc) {
  const raw = String(imageSrc || '').trim();
  if (!raw || /^https?:\/\//i.test(raw) || raw.startsWith('data:')) {
    return null;
  }

  const normalized = raw
    .replace(/^(?:\.\.\/)+/, '')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .split(/[?#]/)[0];

  if (!normalized || normalized.includes('..')) {
    return null;
  }

  if (IMAGE_DIMENSIONS_CACHE.has(normalized)) {
    return IMAGE_DIMENSIONS_CACHE.get(normalized);
  }

  const staticRoot = path.resolve(ROOT_DIR, 'static');
  const candidate = path.resolve(staticRoot, normalized);
  if (!candidate.startsWith(staticRoot + path.sep) || !fs.existsSync(candidate)) {
    IMAGE_DIMENSIONS_CACHE.set(normalized, null);
    return null;
  }

  let result = null;
  try {
    const ext = path.extname(candidate).toLowerCase();
    const buf = fs.readFileSync(candidate);

    if (ext === '.png' && buf.length >= 24 && buf.toString('ascii', 1, 4) === 'PNG') {
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      if (width > 0 && height > 0) result = { width, height };
    } else if ((ext === '.jpg' || ext === '.jpeg') && buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        const blockLen = buf.readUInt16BE(offset + 2);
        if (marker >= 0xc0 && marker <= 0xc3 && marker !== 0xc4) {
          const height = buf.readUInt16BE(offset + 5);
          const width = buf.readUInt16BE(offset + 7);
          if (width > 0 && height > 0) result = { width, height };
          break;
        }
        if (blockLen < 2) break;
        offset += 2 + blockLen;
      }
    } else if (ext === '.webp' && buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X' && buf.length >= 30) {
        const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        if (width > 0 && height > 0) result = { width, height };
      } else if (chunk === 'VP8 ' && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        const width = buf.readUInt16LE(26) & 0x3fff;
        const height = buf.readUInt16LE(28) & 0x3fff;
        if (width > 0 && height > 0) result = { width, height };
      } else if (chunk === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
        const bits = buf.readUInt32LE(21);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        if (width > 0 && height > 0) result = { width, height };
      }
    } else if (ext === '.svg') {
      const svgText = buf.toString('utf8', 0, Math.min(buf.length, 4096));
      const vbMatch = svgText.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vbMatch) {
        const width = Math.round(Number(vbMatch[1]));
        const height = Math.round(Number(vbMatch[2]));
        if (width > 0 && height > 0) result = { width, height };
      }
    }
  } catch {
    result = null;
  }

  IMAGE_DIMENSIONS_CACHE.set(normalized, result);
  return result;
}

/**
 * Formats HTML `width="..." height="..."` attributes when local intrinsic dimensions exist.
 */
export function formatImageDimensionAttrs(imageSrc) {
  const dims = readLocalImageDimensions(imageSrc);
  if (!dims) return '';
  return ` width="${dims.width}" height="${dims.height}"`;
}

export function normalizeDateString(rawValue, fieldName, filePath, { allowYearMonth = false } = {}) {
  if (!rawValue) return '';
  if (rawValue instanceof Date && !Number.isNaN(rawValue.getTime())) {
    return rawValue.toISOString().slice(0, 10);
  }
  const str = String(rawValue).trim();
  if (ISO_DATE_REGEX.test(str)) return str;
  if (allowYearMonth && /^\d{4}(?:-\d{2})?$/.test(str)) return str;
  throw new Error(`Invalid ${fieldName} "${str}" in ${filePath}. Expected YYYY-MM-DD.`);
}

export function estimateReadingTime(markdownBody) {
  const plainText = String(markdownBody || '')
    .replace(/```[\s\S]*?```/g, ' code ')
    .replace(/`[^`]*`/g, ' code ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~|`-]/g, ' ')
    .trim();
  const words = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function normalizeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '').trim()).filter(Boolean);
}

export function normalizeReferences(value, filePath) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const label = String(entry.label || entry.title || '').trim();
      const rawUrl = String(entry.url || '').trim();
      const safeUrl = sanitizeLinkUrl(rawUrl);
      if (rawUrl && !safeUrl) {
        throw new Error(`Unsafe reference URL "${rawUrl}" in ${filePath}. Only https:// or http:// links are permitted.`);
      }
      if (!label && !safeUrl) return null;
      return { label: label || safeUrl, url: safeUrl };
    })
    .filter(Boolean);
}

/**
 * Recursively collects candidate Markdown files under a content directory,
 * strictly skipping templates (`_*`), hidden files/dirs (`.*`), `README.md`,
 * and blocked directories (`drafts`, `private`).
 */
export function collectMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = entry.name;
    if (name.startsWith('.') || name.startsWith('_')) continue;
    const fullPath = path.join(dir, name);
    if (entry.isDirectory()) {
      if (IGNORED_DIR_NAMES.has(name.toLowerCase())) continue;
      results.push(...collectMarkdownFiles(fullPath));
    } else if (entry.isFile()) {
      if (name.toLowerCase() === 'readme.md') continue;
      if (name.toLowerCase().endsWith('.md')) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

/**
 * Parses YAML frontmatter safely via `gray-matter` while blocking executable JS engines.
 */
export function parseSafeFrontmatter(filePath) {
  const relPath = path.relative(ROOT_DIR, filePath);
  const raw = fs.readFileSync(filePath, 'utf8');

  const parsed = matter(raw, {
    engines: {
      js: () => {
        throw new Error(`Executable JavaScript frontmatter is forbidden in ${relPath}.`);
      },
      javascript: () => {
        throw new Error(`Executable JavaScript frontmatter is forbidden in ${relPath}.`);
      },
    },
  });

  return {
    relPath: relPath.replace(/\\/g, '/'),
    data: parsed.data || {},
    content: parsed.content || '',
  };
}

/**
 * Renders a single accessible code block with language badge and Copy button.
 */
export function renderCodeBlockHtml(codeContent, rawLang, lang = 'en', caption = '') {
  const ui = CODE_UI_COPY[lang] || CODE_UI_COPY.en;
  const langLabel = String(rawLang || '').replace(/[^a-zA-Z0-9_+#.-]/g, '') || ui.codeBlockLabel;
  const headerTitle = caption ? `${escapeHtml(caption)} · ${escapeHtml(langLabel)}` : escapeHtml(langLabel);
  const preAriaLabel = caption
    ? `${caption} (${langLabel})`
    : `${ui.scrollableCode} (${langLabel})`;
  return [
    '<div class="article-code-block">',
    '<div class="article-code-header">',
    `<span class="article-code-lang">${headerTitle}</span>`,
    `<button type="button" class="article-code-copy-btn" data-copy-code aria-label="${escapeHtml(ui.copyCode)}">${escapeHtml(ui.copyCode)}</button>`,
    '</div>',
    `<pre class="article-pre" tabindex="0" role="region" aria-label="${escapeHtml(preAriaLabel)}"><code>${escapeHtml(codeContent || '')}</code></pre>`,
    '</div>',
  ].join('');
}

/**
 * Renders Markdown safely with raw HTML disabled, deterministic heading IDs,
 * Table of Contents extraction (can append to an existing ToC + ID registry),
 * safe links/images, responsive tables, and accessible copy-code blocks.
 */
export function renderSafeMarkdown(markdownBody, lang, { toc = [], usedHeadingIds = new Map() } = {}) {
  const ui = CODE_UI_COPY[lang] || CODE_UI_COPY.en;
  const md = new MarkdownIt({
    html: false,
    xhtmlOut: false,
    breaks: false,
    linkify: false,
    typographer: false,
  });

  md.validateLink = (url) => Boolean(sanitizeLinkUrl(url));

  const defaultLinkOpen =
    md.renderer.rules.link_open ||
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  const defaultLinkClose =
    md.renderer.rules.link_close ||
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  const externalLinkStack = [];

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const rawHref = token.attrGet('href') || '';
    const safeHref = sanitizeLinkUrl(rawHref);
    let isExternal = false;
    if (!safeHref) {
      token.attrSet('href', '#');
    } else {
      token.attrSet('href', safeHref);
      if (/^https?:\/\//i.test(safeHref)) {
        token.attrSet('target', '_blank');
        token.attrSet('rel', 'noopener noreferrer');
        isExternal = true;
      }
    }
    externalLinkStack.push(isExternal);
    return defaultLinkOpen(tokens, idx, options, env, self);
  };

  md.renderer.rules.link_close = (tokens, idx, options, env, self) => {
    const isExternal = externalLinkStack.pop();
    const hint = isExternal
      ? `<span class="sr-only sr-new-tab-hint"> (${escapeHtml(ui.opensInNewTab)})</span>`
      : '';
    return `${hint}${defaultLinkClose(tokens, idx, options, env, self)}`;
  };

  md.renderer.rules.image = (tokens, idx) => {
    const token = tokens[idx];
    const rawSrc = token.attrGet('src') || '';
    const safeSrc = sanitizeImageUrl(rawSrc, '../../../');
    const alt = escapeHtml(token.content || '');
    const title = escapeHtml(token.attrGet('title') || '');
    if (!safeSrc) {
      return alt ? `<span class="article-image-blocked">[${alt}]</span>` : '';
    }
    const caption = title || alt;
    const dimAttrs = formatImageDimensionAttrs(safeSrc);
    return [
      '<figure class="article-figure">',
      `<img src="${escapeHtml(safeSrc)}" alt="${alt}"${dimAttrs} loading="lazy" decoding="async" class="article-img" />`,
      caption ? `<figcaption class="article-figcaption">${caption}</figcaption>` : '',
      '</figure>',
    ].join('');
  };

  md.core.ruler.push('heading_ids_and_toc', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i += 1) {
      if (tokens[i].type === 'heading_open') {
        const tag = tokens[i].tag;
        const level = Number(tag.slice(1));
        const inlineToken = tokens[i + 1];
        const headingText = inlineToken && inlineToken.type === 'inline' ? inlineToken.content.trim() : '';
        const baseId = slugifyHeading(headingText);
        const count = usedHeadingIds.get(baseId) || 0;
        usedHeadingIds.set(baseId, count + 1);
        const uniqueId = count === 0 ? baseId : `${baseId}-${count + 1}`;
        tokens[i].attrSet('id', uniqueId);
        if ((level === 2 || level === 3) && headingText) {
          toc.push({ level, id: uniqueId, text: headingText });
        }
      }
    }
  });

  md.renderer.rules.table_open = () =>
    `<div class="article-table-wrap" tabindex="0" role="region" aria-label="${escapeHtml(ui.scrollableTable)}"><table class="article-table">`;
  md.renderer.rules.table_close = () => '</table></div>';

  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const rawInfo = (token.info || '').trim().split(/\s+/)[0] || '';
    return renderCodeBlockHtml(token.content || '', rawInfo, lang);
  };

  const html = md.render(markdownBody || '');
  return { html, toc };
}

/**
 * Allocates a unique deterministic heading ID and registers it in the Table of Contents.
 */
export function registerTocHeading(text, level, toc, usedHeadingIds) {
  const baseId = slugifyHeading(text);
  const count = usedHeadingIds.get(baseId) || 0;
  usedHeadingIds.set(baseId, count + 1);
  const uniqueId = count === 0 ? baseId : `${baseId}-${count + 1}`;
  if ((level === 2 || level === 3) && text) {
    toc.push({ level, id: uniqueId, text });
  }
  return uniqueId;
}

export function renderTocHtml(toc, headingText) {
  if (!Array.isArray(toc) || toc.length < 2) return '';
  return [
    `<nav class="article-toc" aria-label="${escapeHtml(headingText)}">`,
    `  <h2 class="article-toc-title">${escapeHtml(headingText)}</h2>`,
    '  <ol class="article-toc-list">',
    ...toc.map(
      (item) =>
        `    <li class="article-toc-item article-toc-item--l${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`
    ),
    '  </ol>',
    '</nav>',
  ].join('\n');
}

export function renderPrevNextHtml({ prevItem, nextItem, prevLabel, nextLabel, allHref, allLabel }) {
  const hasPrevNext = Boolean(prevItem || nextItem);
  const prevNextGrid = hasPrevNext
    ? [
        '<div class="detail-prev-next">',
        prevItem
          ? `  <a href="${escapeHtml(prevItem.href)}" class="detail-pager-link detail-pager-link--prev"><span class="detail-pager-kicker">← ${escapeHtml(prevLabel)}</span><span class="detail-pager-title">${escapeHtml(prevItem.title)}</span></a>`
          : '  <span></span>',
        nextItem
          ? `  <a href="${escapeHtml(nextItem.href)}" class="detail-pager-link detail-pager-link--next"><span class="detail-pager-kicker">${escapeHtml(nextLabel)} →</span><span class="detail-pager-title">${escapeHtml(nextItem.title)}</span></a>`
          : '  <span></span>',
        '</div>',
      ].join('\n')
    : '';

  return [
    '<footer class="article-footer-nav">',
    prevNextGrid,
    `  <div class="detail-back-row"><a href="${escapeHtml(allHref)}" class="inline-link" data-preserve-lang>${escapeHtml(allLabel)}</a></div>`,
    '</footer>',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Cleans previously generated `/<lang>/<section>/` directories cleanly so deleted
 * or unpublished items never leave stale static HTML files behind.
 */
export function cleanGeneratedSectionDirectories(sections) {
  for (const lang of SUPPORTED_CONTENT_LANGS) {
    for (const section of sections) {
      const outDir = path.resolve(ROOT_DIR, lang, section);
      if (outDir.startsWith(ROOT_DIR + path.sep) && fs.existsSync(outDir)) {
        fs.rmSync(outDir, { recursive: true, force: true });
      }
    }
    const langDir = path.resolve(ROOT_DIR, lang);
    if (langDir.startsWith(ROOT_DIR + path.sep) && fs.existsSync(langDir)) {
      const remaining = fs.readdirSync(langDir);
      if (remaining.length === 0) {
        fs.rmdirSync(langDir);
      }
    }
  }
}

/**
 * Writes a static HTML page under `/{lang}/{section}/{slug}/index.html` with strict path confinement.
 */
export function writeScopedStaticPage(lang, section, slug, html) {
  const sectionRoot = path.resolve(ROOT_DIR, lang, section);
  const targetDir = path.resolve(sectionRoot, slug);
  const targetFile = path.resolve(targetDir, 'index.html');
  if (
    !sectionRoot.startsWith(ROOT_DIR + path.sep) ||
    !targetDir.startsWith(sectionRoot + path.sep) ||
    !targetFile.startsWith(targetDir + path.sep)
  ) {
    throw new Error(`Path traversal check failed for ${lang}/${section}/${slug}.`);
  }
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');
}

/**
 * Renders the shared standalone HTML shell for blog articles, project case studies,
 * and cybersecurity laboratory detail pages (depth = 3 -> `../../../`).
 */
export function renderStandaloneShellHtml({
  lang,
  contentType,
  slug,
  contentId = '',
  translationState = '',
  sourceLang = '',
  availableLangs,
  pageTitle,
  metaDescription,
  author = SITE_CONFIG.displayName,
  ogType = 'article',
  extraHeadMeta = '',
  activeNav = 'blog',
  mainContentHtml,
  shareTitle,
  baseUrl = SITE_CONFIG.publicSiteUrl,
  socialImage = null,
  jsonLd = null,
  includeRss = false,
}) {
  const htmlLang = SITE_CONFIG.locales[lang]?.htmlLang || lang;
  const ogLocale = SITE_CONFIG.locales[lang]?.ogLocale || 'en_US';
  const dict = I18N_DICTS[lang] || I18N_DICTS.en;
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const siteName = SITE_CONFIG.seo?.siteName || `${SITE_CONFIG.displayName} — Cybersecurity Portfolio`;
  const canonicalUrl = buildAbsoluteSiteUrl(`${lang}/${contentType}/${slug}/`, siteRoot);
  const resolvedSocial = socialImage || resolveSocialImage('', siteRoot, pageTitle);

  const hreflangAlternates = buildHreflangAlternates(`${contentType}/${slug}`, availableLangs, siteRoot);
  const hreflangLinks = hreflangAlternates
    .map(
      (alt) => `  <link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`
    )
    .join('\n');

  const ogImageDimensionTags =
    resolvedSocial.width && resolvedSocial.height
      ? [
          `  <meta property="og:image:width" content="${escapeHtml(resolvedSocial.width)}" />`,
          `  <meta property="og:image:height" content="${escapeHtml(resolvedSocial.height)}" />`,
        ].join('\n')
      : '';

  const rssDiscoveryBlock = includeRss ? `\n${renderRssAutodiscoveryLinks(siteRoot, lang)}` : '';
  const jsonLdBlock = jsonLd ? `\n${renderJsonLdTag(jsonLd)}` : '';

  const langQuery = lang === 'en' ? '' : `?lang=${lang}`;
  const navActive = (key) => (activeNav === key ? ' active" aria-current="page' : '');
  const extraHtmlAttrs = [
    contentId ? ` data-content-id="${escapeHtml(contentId)}"` : '',
    translationState ? ` data-translation-state="${escapeHtml(translationState)}"` : '',
    sourceLang ? ` data-source-lang="${escapeHtml(sourceLang)}"` : '',
  ].join('');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(htmlLang)}" data-content-type="${escapeHtml(contentType)}" data-article-lang="${escapeHtml(lang)}" data-article-slug="${escapeHtml(slug)}" data-available-langs="${escapeHtml(availableLangs.join(','))}"${extraHtmlAttrs}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self' mailto:; upgrade-insecure-requests"
  />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <title>${escapeHtml(pageTitle)} — ${escapeHtml(SITE_CONFIG.displayName)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}" />
  <meta name="author" content="${escapeHtml(author)}" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:site_name" content="${escapeHtml(siteName)}" />
  <meta property="og:locale" content="${escapeHtml(ogLocale)}" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDescription)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(resolvedSocial.url)}" />
${ogImageDimensionTags ? `${ogImageDimensionTags}\n` : ''}  <meta property="og:image:alt" content="${escapeHtml(resolvedSocial.alt)}" />
${extraHeadMeta ? `${extraHeadMeta}\n` : ''}  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(resolvedSocial.url)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(resolvedSocial.alt)}" />

  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" id="canonical-link" />
${hreflangLinks}${rssDiscoveryBlock}${jsonLdBlock}

  <link rel="icon" type="image/svg+xml" href="../../../favicon.svg" />
  <script src="../../../theme-init.js"></script>
  <link rel="stylesheet" href="../../../src/styles/main.css" />
</head>
<body>
  <a href="#main-content" class="skip-link" data-i18n="a11y.skipToContent">Skip to main content</a>
  <div id="sidebar-backdrop" class="sidebar-backdrop" hidden></div>

  <div class="app-shell">
    <aside id="sidebar" class="sidebar" aria-label="Primary profile and navigation">
      <div class="sidebar-profile">
        <button id="sidebar-close-btn" type="button" class="sidebar-close-btn" aria-label="Close navigation menu">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <a href="../../../${langQuery}" class="sidebar-brand-link" data-preserve-lang>
          <div class="avatar-frame">
            <picture class="avatar-picture">
              <source
                type="image/webp"
                srcset="../../../profile-photo-164.webp 164w, ../../../profile-photo.webp 301w"
                sizes="82px"
              />
              <img
                src="../../../profile-photo.jpg"
                alt="Portrait of Elisângelo Freire"
                class="avatar-photo"
                width="82"
                height="82"
                loading="eager"
                decoding="async"
                fetchpriority="high"
              />
            </picture>
          </div>
          <p class="sidebar-name">Elisângelo Freire</p>
        </a>
        <p class="sidebar-positioning" data-i18n="profile.positioning">${escapeHtml(getByPath(dict, 'profile.positioning') || 'Cybersecurity Analyst in Training')}</p>
        <p class="sidebar-location">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span data-i18n="profile.location">${escapeHtml(getByPath(dict, 'profile.location') || 'Marseille, France')}</span>
        </p>
      </div>

      <nav class="sidebar-nav" aria-label="Main sections">
        <ul class="sidebar-nav-list">
          <li><a href="../../../${langQuery}" class="sidebar-link" data-preserve-lang><span class="sidebar-num">01</span><span data-i18n="nav.home">${escapeHtml(getByPath(dict, 'nav.home') || 'Home')}</span></a></li>
          <li><a href="../../../${langQuery}#about" class="sidebar-link" data-preserve-lang><span class="sidebar-num">02</span><span data-i18n="nav.about">${escapeHtml(getByPath(dict, 'nav.about') || 'About')}</span></a></li>
          <li><a href="../../../${langQuery}#skills" class="sidebar-link" data-preserve-lang><span class="sidebar-num">03</span><span data-i18n="nav.skills">${escapeHtml(getByPath(dict, 'nav.skills') || 'Skills')}</span></a></li>
          <li><a href="../../../projects/${langQuery}" class="sidebar-link${navActive('projects')}" data-preserve-lang><span class="sidebar-num">04</span><span data-i18n="nav.portfolio">${escapeHtml(getByPath(dict, 'nav.portfolio') || 'Portfolio')}</span></a></li>
          <li><a href="../../../labs/${langQuery}" class="sidebar-link${navActive('labs')}" data-preserve-lang><span class="sidebar-num">05</span><span data-i18n="nav.labs">${escapeHtml(getByPath(dict, 'nav.labs') || 'Cybersecurity Labs')}</span></a></li>
          <li><a href="../../../${langQuery}#learning-journey" class="sidebar-link" data-preserve-lang><span class="sidebar-num">06</span><span data-i18n="nav.journey">${escapeHtml(getByPath(dict, 'nav.journey') || 'Learning Journey')}</span></a></li>
          <li><a href="../../../${langQuery}#certifications" class="sidebar-link" data-preserve-lang><span class="sidebar-num">07</span><span data-i18n="nav.certifications">${escapeHtml(getByPath(dict, 'nav.certifications') || 'Certifications')}</span></a></li>
          <li><a href="../../../${langQuery}#experience" class="sidebar-link" data-preserve-lang><span class="sidebar-num">08</span><span data-i18n="nav.experience">${escapeHtml(getByPath(dict, 'nav.experience') || 'Experience')}</span></a></li>
          <li><a href="../../../blog/${langQuery}" class="sidebar-link${navActive('blog')}" data-preserve-lang><span class="sidebar-num">09</span><span data-i18n="nav.blog">${escapeHtml(getByPath(dict, 'nav.blog') || 'Technical Blog')}</span></a></li>
          <li><a href="../../../${langQuery}#contact" class="sidebar-link" data-preserve-lang><span class="sidebar-num">10</span><span data-i18n="nav.contact">${escapeHtml(getByPath(dict, 'nav.contact') || 'Contact')}</span></a></li>
        </ul>
      </nav>

      <div class="sidebar-footer">
        <a id="sidebar-github-link" href="${escapeHtml(SITE_CONFIG.githubProfileUrl)}" target="_blank" rel="noopener noreferrer" class="sidebar-social-btn" data-i18n-aria="a11y.githubProfile" data-tooltip="GitHub" aria-label="View GitHub profile">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2A10 10 0 0 0 2 12C2 16.42 4.87 20.17 8.84 21.5C9.34 21.58 9.5 21.27 9.5 21C9.5 20.77 9.5 20.14 9.5 19.31C6.73 19.91 6.14 17.97 6.14 17.97C5.68 16.81 5.03 16.5 5.03 16.5C4.12 15.88 5.1 15.9 5.1 15.9C6.1 15.97 6.63 16.93 6.63 16.93C7.5 18.45 8.97 18 9.54 17.76C9.63 17.11 9.89 16.67 10.17 16.42C7.95 16.17 5.62 15.31 5.62 11.5C5.62 10.39 6 9.5 6.65 8.79C6.55 8.54 6.2 7.5 6.75 6.15C6.75 6.15 7.59 5.88 9.5 7.17C10.29 6.95 11.15 6.84 12 6.84C12.85 6.84 13.71 6.95 14.5 7.17C16.41 5.88 17.25 6.15 17.25 6.15C17.8 7.5 17.45 8.54 17.35 8.79C18 9.5 18.38 10.39 18.38 11.5C18.38 15.32 16.04 16.16 13.81 16.41C14.17 16.72 14.5 17.33 14.5 18.26C14.5 19.6 14.5 20.68 14.5 21C14.5 21.27 14.66 21.59 15.17 21.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
          </svg>
        </a>
        <a id="sidebar-linkedin-link" href="${escapeHtml(SITE_CONFIG.linkedinUrl)}" target="_blank" rel="noopener noreferrer" class="sidebar-social-btn" data-i18n-aria="a11y.linkedinProfile" data-tooltip="LinkedIn" aria-label="View LinkedIn profile">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
          </svg>
        </a>
        <a id="sidebar-credly-link" href="${escapeHtml(SITE_CONFIG.credlyUrl)}" target="_blank" rel="noopener noreferrer" class="sidebar-social-btn" data-i18n-aria="a11y.credlyProfile" data-tooltip="Credly" aria-label="View Credly credentials">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="6"></circle>
            <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path>
          </svg>
        </a>
        <button id="sidebar-share-btn" type="button" class="sidebar-social-btn share-trigger-btn" data-i18n-aria="a11y.sharePortfolio" data-tooltip="Share" aria-label="Share this page">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3"></circle>
            <circle cx="6" cy="12" r="3"></circle>
            <circle cx="18" cy="19" r="3"></circle>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
          </svg>
        </button>
      </div>
    </aside>

    <div class="workspace">
      <header class="topbar">
        <div class="topbar-mobile-brand">
          <button id="mobile-menu-btn" type="button" class="mobile-menu-btn" aria-label="Open navigation menu" aria-controls="sidebar" aria-expanded="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6"></line>
              <line x1="4" y1="12" x2="20" y2="12"></line>
              <line x1="4" y1="18" x2="20" y2="18"></line>
            </svg>
          </button>
          <a href="../../../${langQuery}" class="mobile-brand-name" data-preserve-lang>Elisângelo Freire</a>
        </div>

        <div class="topbar-actions">
          <div class="lang-switcher" role="group" aria-label="Language selector">
            <button type="button" class="lang-btn${lang === 'en' ? ' active' : ''}" data-lang="en" lang="en" aria-label="English" aria-pressed="${lang === 'en'}">EN</button>
            <button type="button" class="lang-btn${lang === 'fr' ? ' active' : ''}" data-lang="fr" lang="fr" aria-label="Français" aria-pressed="${lang === 'fr'}">FR</button>
            <button type="button" class="lang-btn${lang === 'pt' ? ' active' : ''}" data-lang="pt" lang="pt-PT" aria-label="Português (Portugal)" aria-pressed="${lang === 'pt'}">PT</button>
          </div>

          <button type="button" id="theme-toggle-btn" class="theme-toggle-btn" aria-pressed="false" aria-label="Switch to dark mode" title="Switch to dark mode">
            <svg class="icon-moon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
            </svg>
            <svg class="icon-sun" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4"></circle>
              <path d="M12 2v2"></path>
              <path d="M12 20v2"></path>
              <path d="m4.93 4.93 1.41 1.41"></path>
              <path d="m17.66 17.66 1.41 1.41"></path>
              <path d="M2 12h2"></path>
              <path d="M20 12h2"></path>
              <path d="m6.34 17.66-1.41 1.41"></path>
              <path d="m19.07 4.93-1.41 1.41"></path>
            </svg>
          </button>

          <a href="../../../cv/${langQuery}" id="header-cv-btn" class="btn btn-primary btn-sm" data-preserve-lang data-i18n="actions.downloadCv">${escapeHtml(getByPath(dict, 'actions.downloadCv') || 'View CV')}</a>
        </div>
      </header>

      <main id="main-content" class="main-content">
${mainContentHtml}
      </main>

      <footer class="site-footer">
        <div class="container footer-inner">
          <p class="footer-copy">
            &copy; <span id="footer-year">2026</span> Elisângelo Afonseca Freire ·
            <span data-i18n="footer.subtitle">${escapeHtml(getByPath(dict, 'footer.subtitle') || 'Cybersecurity Analyst in Training · Security Operations · Linux · Azure Cloud Security')}</span>
          </p>
          <div class="footer-links">
            <a href="../../../${langQuery}" data-preserve-lang data-i18n="nav.home">${escapeHtml(getByPath(dict, 'nav.home') || 'Home')}</a>
            <a href="../../../projects/${langQuery}" data-preserve-lang data-i18n="nav.portfolio">${escapeHtml(getByPath(dict, 'nav.portfolio') || 'Portfolio')}</a>
            <a href="../../../labs/${langQuery}" data-preserve-lang data-i18n="nav.labs">${escapeHtml(getByPath(dict, 'nav.labs') || 'Cybersecurity Labs')}</a>
            <a href="../../../blog/${langQuery}" data-preserve-lang data-i18n="nav.blog">${escapeHtml(getByPath(dict, 'nav.blog') || 'Technical Blog')}</a>
            <a href="../../../cv/${langQuery}" data-preserve-lang>CV</a>
            <a href="${escapeHtml(SITE_CONFIG.githubProfileUrl)}" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href="mailto:${escapeHtml(SITE_CONFIG.email)}">${escapeHtml(SITE_CONFIG.email)}</a>
            <a href="../../../privacy/${langQuery}" data-preserve-lang data-i18n="footer.privacy">${escapeHtml(getByPath(dict, 'footer.privacy') || 'Privacy Policy')}</a>
            <a href="../../../legal/${langQuery}" data-preserve-lang data-i18n="footer.legal">${escapeHtml(getByPath(dict, 'footer.legal') || 'Legal Notice')}</a>
          </div>
        </div>
      </footer>
    </div>
  </div>

  <!-- Share Modal -->
  <div id="share-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="share-modal-title" hidden>
    <div class="modal-dialog modal-dialog--share">
      <div class="modal-header">
        <div>
          <p class="modal-kicker" data-i18n="shareModal.kicker">${escapeHtml(getByPath(dict, 'shareModal.kicker') || 'Share')}</p>
          <h2 id="share-modal-title" class="modal-title">${escapeHtml(shareTitle || pageTitle)}</h2>
        </div>
        <button type="button" class="modal-close-btn" data-close-modal="share-modal" aria-label="Close dialog">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="modal-body">
        <p class="about-text" data-i18n="shareModal.description">${escapeHtml(getByPath(dict, 'shareModal.description') || '')}</p>
        <div class="share-url-row">
          <input id="share-url-input" type="text" readonly aria-label="Page URL" />
          <button type="button" id="share-copy-btn" class="btn btn-primary btn-sm" data-i18n="shareModal.copyLink">${escapeHtml(getByPath(dict, 'shareModal.copyLink') || 'Copy Link')}</button>
        </div>
        <div class="share-channels">
          <a id="share-linkedin-link" href="https://www.linkedin.com/" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" data-i18n="shareModal.linkedin">${escapeHtml(getByPath(dict, 'shareModal.linkedin') || 'Share on LinkedIn')}</a>
          <a id="share-email-link" href="mailto:?" class="btn btn-secondary btn-sm" data-i18n="shareModal.email">${escapeHtml(getByPath(dict, 'shareModal.email') || 'Share via Email')}</a>
        </div>
      </div>
    </div>
  </div>

  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>

  <script type="module" src="../../../src/pages/article.js"></script>
</body>
</html>
`;
}
