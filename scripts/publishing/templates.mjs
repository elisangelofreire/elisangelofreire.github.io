/**
 * Shared HTML template blocks and cross-link section builders for standalone detail pages.
 */

import { SITE_CONFIG, buildGitHubRepoUrl } from '../../src/config/site.config.js';
import { escapeHtml, getByPath, pickLocale, registerTocHeading } from '../lib/content-engine.mjs';
import { projectsData, labsData } from './utils.mjs';

/**
 * Render a string (split on blank lines into paragraphs) or string array (as `<ul>`) safely.
 * @param {unknown} value
 * @returns {string}
 */
export function renderTextOrListContent(value) {
  if (Array.isArray(value)) {
    const items = value.map((v) => String(v ?? '').trim()).filter(Boolean);
    if (items.length === 0) return '';
    return `<ul>\n${items.map((item) => `  <li>${escapeHtml(item)}</li>`).join('\n')}\n</ul>`;
  }
  const text = String(value ?? '').trim();
  if (!text) return '';
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');
}

/**
 * Create a structured `<section>` accumulator that keeps the Table of Contents synchronized.
 * @param {Array<{ id: string, text: string, level: number }>} toc
 * @param {Map<string, number>} usedHeadingIds
 */
export function createSectionCollector(toc, usedHeadingIds) {
  /** @type {string[]} */
  const sectionsHtml = [];

  /**
   * Append a non-empty structured section and register its heading in the ToC.
   * @param {string} headingText
   * @param {string} innerHtml
   */
  const appendStructuredSection = (headingText, innerHtml) => {
    if (!innerHtml) return;
    const id = registerTocHeading(headingText, 2, toc, usedHeadingIds);
    sectionsHtml.push(
      [
        `<section class="detail-section" aria-labelledby="${escapeHtml(id)}">`,
        `  <h2 id="${escapeHtml(id)}">${escapeHtml(headingText)}</h2>`,
        innerHtml,
        '</section>',
      ].join('\n')
    );
  };

  return { sectionsHtml, appendStructuredSection };
}

/**
 * Render the Related Projects cross-link block.
 * @param {string[]} projectIds
 * @param {string} lang
 * @param {Record<string, any>} registries
 * @param {Record<string, any>} ui
 * @returns {string}
 */
export function renderRelatedProjectsBlock(projectIds, lang, registries, ui) {
  if (!Array.isArray(projectIds) || projectIds.length === 0) return '';
  /** @type {Array<{ title: string, summary: string, detailHref: string, githubUrl: string }>} */
  const items = [];
  for (const id of projectIds) {
    const page = registries.findProject(id, lang);
    if (page) {
      items.push({
        title: page.title,
        summary: page.description,
        detailHref: `../../../${page.urlPath}`,
        githubUrl: page.githubUrl,
      });
      continue;
    }
    const fallback = (projectsData.projects || []).find((p) => p.id === id && p.published === true);
    if (!fallback) continue;
    items.push({
      title: pickLocale(fallback.displayName, lang),
      summary: pickLocale(fallback.shortDescription, lang),
      detailHref: `../../../projects/${lang === 'en' ? '' : `?lang=${lang}`}`,
      githubUrl: fallback.repository ? buildGitHubRepoUrl(fallback.repository) : '',
    });
  }

  if (items.length === 0) return '';

  return [
    '<section class="article-related-block" aria-labelledby="related-projects-heading">',
    `  <h2 id="related-projects-heading" class="article-related-heading">${escapeHtml(ui.relatedProjectsHeading)}</h2>`,
    '  <div class="article-related-grid">',
    ...items.map((proj) =>
      [
        '    <article class="article-related-card">',
        `      <h3 class="article-related-title">${escapeHtml(proj.title)}</h3>`,
        proj.summary ? `      <p class="article-related-summary">${escapeHtml(proj.summary)}</p>` : '',
        '      <div class="article-related-links">',
        `        <a href="${escapeHtml(proj.detailHref)}" class="inline-link">${escapeHtml(ui.viewCaseStudy)}</a>`,
        proj.githubUrl
          ? `        <a href="${escapeHtml(proj.githubUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link">${escapeHtml(ui.viewOnGithub)}</a>`
          : '',
        '      </div>',
        '    </article>',
      ]
        .filter(Boolean)
        .join('\n')
    ),
    '  </div>',
    '</section>',
  ].join('\n');
}

/**
 * Render the Related Cybersecurity Labs cross-link block.
 * @param {string[]} labIds
 * @param {string} lang
 * @param {Record<string, any>} registries
 * @param {Record<string, any>} ui
 * @returns {string}
 */
export function renderRelatedLabsBlock(labIds, lang, registries, ui) {
  if (!Array.isArray(labIds) || labIds.length === 0) return '';
  /** @type {Array<{ title: string, summary: string, detailHref: string }>} */
  const items = [];
  for (const id of labIds) {
    const page = registries.findLab(id, lang);
    if (page) {
      items.push({
        title: `${page.id}: ${page.title}`,
        summary: page.description,
        detailHref: `../../../${page.urlPath}`,
      });
      continue;
    }
    const fallback = (labsData.labs || []).find(
      (l) => l.published === true && (l.id === id || l.id.toLowerCase() === String(id).toLowerCase())
    );
    if (!fallback) continue;
    items.push({
      title: `${fallback.id}: ${pickLocale(fallback.title, lang)}`,
      summary: pickLocale(fallback.implementation, lang),
      detailHref: `../../../labs/${lang === 'en' ? '' : `?lang=${lang}`}`,
    });
  }

  if (items.length === 0) return '';

  return [
    '<section class="article-related-block" aria-labelledby="related-labs-heading">',
    `  <h2 id="related-labs-heading" class="article-related-heading">${escapeHtml(ui.relatedLabsHeading)}</h2>`,
    '  <div class="article-related-grid">',
    ...items.map((lab) =>
      [
        '    <article class="article-related-card">',
        `      <h3 class="article-related-title">${escapeHtml(lab.title)}</h3>`,
        lab.summary ? `      <p class="article-related-summary">${escapeHtml(lab.summary)}</p>` : '',
        '      <div class="article-related-links">',
        `        <a href="${escapeHtml(lab.detailHref)}" class="inline-link">${escapeHtml(ui.viewLab)}</a>`,
        '      </div>',
        '    </article>',
      ]
        .filter(Boolean)
        .join('\n')
    ),
    '  </div>',
    '</section>',
  ].join('\n');
}

/**
 * Render the Related Articles cross-link block.
 * @param {string[]} articleSlugs
 * @param {string} lang
 * @param {Record<string, any>} registries
 * @param {Record<string, any>} ui
 * @returns {string}
 */
export function renderRelatedArticlesBlock(articleSlugs, lang, registries, ui) {
  if (!Array.isArray(articleSlugs) || articleSlugs.length === 0) return '';
  const items = articleSlugs.map((slug) => registries.findArticle(slug, lang)).filter(Boolean);
  if (items.length === 0) return '';

  return [
    '<section class="article-related-block" aria-labelledby="related-articles-heading">',
    `  <h2 id="related-articles-heading" class="article-related-heading">${escapeHtml(ui.relatedArticlesHeading)}</h2>`,
    '  <div class="article-related-grid">',
    ...items.map((art) =>
      [
        '    <article class="article-related-card">',
        `      <h3 class="article-related-title">${escapeHtml(art.title)}</h3>`,
        art.description ? `      <p class="article-related-summary">${escapeHtml(art.description)}</p>` : '',
        '      <div class="article-related-links">',
        `        <a href="../../../${escapeHtml(art.urlPath)}" class="inline-link">${escapeHtml(ui.readArticle)}</a>`,
        '      </div>',
        '    </article>',
      ]
        .filter(Boolean)
        .join('\n')
    ),
    '  </div>',
    '</section>',
  ].join('\n');
}

/**
 * Render external references and documentation links.
 * @param {Array<{ label: string, url: string }>} references
 * @param {Record<string, any>} ui
 * @returns {string}
 */
export function renderReferencesBlock(references, ui) {
  if (!Array.isArray(references) || references.length === 0) return '';
  return [
    '<section class="article-related-block" aria-labelledby="article-references-heading">',
    `  <h2 id="article-references-heading" class="article-related-heading">${escapeHtml(ui.referencesHeading)}</h2>`,
    '  <ul class="article-references-list">',
    ...references.map((ref) =>
      ref.url
        ? `    <li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noopener noreferrer" class="contact-link">${escapeHtml(ref.label)} ↗</a></li>`
        : `    <li>${escapeHtml(ref.label)}</li>`
    ),
    '  </ul>',
    '</section>',
  ].join('\n');
}

/**
 * Render sibling language links ("Also available in:") for a multilingual detail page.
 * @param {string} contentType
 * @param {string} slug
 * @param {string} currentLang
 * @param {string[]} availableLangs
 * @param {Record<string, any>} ui
 * @returns {string}
 */
export function renderSiblingLangsBlock(contentType, slug, currentLang, availableLangs, ui) {
  const otherLangs = availableLangs.filter((code) => code !== currentLang);
  if (otherLangs.length === 0) return '';
  const locales = /** @type {Record<string, { nativeLabel?: string }>} */ (SITE_CONFIG.locales);
  return [
    '<div class="article-lang-alts">',
    `  <span class="article-lang-alts-label">${escapeHtml(ui.availableInLabel)}</span>`,
    ...otherLangs.map((code) => {
      const nativeLabel = locales[code]?.nativeLabel || code.toUpperCase();
      return `  <a href="../../../${escapeHtml(code)}/${escapeHtml(contentType)}/${escapeHtml(slug)}/" class="article-lang-alt-link">${escapeHtml(nativeLabel)}</a>`;
    }),
    '</div>',
  ].join('\n');
}

/**
 * Render fallback & translation provenance notices for translated Markdown siblings.
 * @param {Record<string, any>} item
 * @param {string} lang
 * @param {Record<string, any>} dict
 * @returns {string}
 */
export function renderTranslationNoticesBlock(item, lang, dict) {
  const blocks = [
    '<aside id="translation-fallback-notice" class="translation-notice translation-notice--fallback" role="status" hidden>',
    '  <p id="translation-fallback-text"></p>',
    '</aside>',
  ];

  // Show discreet provenance notice ONLY for Markdown-derived generated/reviewed translations
  const state = String(item.translationState || '').toLowerCase();
  const sourceLang = String(item.sourceLang || '').toLowerCase();
  const isTranslatedSibling = sourceLang && sourceLang !== lang;

  if (isTranslatedSibling && (state === 'generated' || state === 'approved' || item.translationReviewed)) {
    const locales = /** @type {Record<string, { nativeLabel?: string }>} */ (SITE_CONFIG.locales);
    const origLabel = getByPath(dict, 'pages.translation.originalLanguage') || 'Original language';
    const sourceNative = locales[sourceLang]?.nativeLabel || sourceLang.toUpperCase();
    const noticeText =
      state === 'approved' || item.translationReviewed
        ? getByPath(dict, 'pages.translation.reviewedNotice') || 'Human-reviewed translation.'
        : getByPath(dict, 'pages.translation.machineTranslatedNotice') ||
          'Translated automatically from the original content with technical terms and code preserved.';
    blocks.push(
      '<aside class="translation-notice translation-notice--provenance">',
      `  <p>${escapeHtml(noticeText)} <strong>${escapeHtml(origLabel)}:</strong> ${escapeHtml(sourceNative)}.</p>`,
      '</aside>'
    );
  }

  return blocks.join('\n');
}
