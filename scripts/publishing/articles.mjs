/**
 * Technical blog article discovery, frontmatter validation, and static HTML generation.
 */

import { SITE_CONFIG } from '../../src/config/site.config.js';
import { CONTENT_STATUS, SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';
import {
  I18N_DICTS,
  escapeHtml,
  getByPath,
  sanitizeImageUrl,
  formatImageDimensionAttrs,
  normalizeDateString,
  estimateReadingTime,
  normalizeStringArray,
  normalizeReferences,
  collectMarkdownFiles,
  parseSafeFrontmatter,
  renderSafeMarkdown,
  renderTocHtml,
  renderPrevNextHtml,
  renderStandaloneShellHtml,
} from '../lib/content-engine.mjs';
import { resolveSocialImage, buildArticleJsonLd } from '../lib/seo-engine.mjs';
import { DETAIL_UI_COPY } from './ui-copy.mjs';
import {
  ARTICLES_CONTENT_DIR,
  ALLOWED_ARTICLE_CATEGORIES,
  normalizeSlug,
  isPublicPublishedMarkdown,
} from './utils.mjs';
import {
  renderRelatedProjectsBlock,
  renderRelatedLabsBlock,
  renderReferencesBlock,
  renderSiblingLangsBlock,
  renderTranslationNoticesBlock,
} from './templates.mjs';

/**
 * Parse and validate a single Markdown article file.
 * Returns `null` for drafts, non-public items, or sensitive entries.
 * @param {string} filePath
 */
export function parseArticleFile(filePath) {
  const { relPath, data: fm, content } = parseSafeFrontmatter(filePath);
  if (!isPublicPublishedMarkdown(fm)) return null;

  const title = String(fm.title || '').trim();
  const slug = normalizeSlug(fm.slug, relPath);
  const description = String(fm.description || fm.summary || '').trim();
  const author = String(fm.author || SITE_CONFIG.displayName).trim();
  const language = String(fm.language || fm.sourceLang || '').trim().toLowerCase();
  const category = String(fm.category || '').trim().toLowerCase();
  const date = normalizeDateString(fm.date || fm.publishedAt, 'date', relPath);
  const updated = normalizeDateString(fm.updated || fm.updatedAt || date, 'updated', relPath);

  if (!title) throw new Error(`Missing required "title" in ${relPath}.`);
  if (!SUPPORTED_CONTENT_LANGS.includes(language)) {
    throw new Error(`Invalid "language" ("${language}") in ${relPath}. Allowed: ${SUPPORTED_CONTENT_LANGS.join(', ')}.`);
  }
  if (!description) throw new Error(`Missing required "description" in ${relPath}.`);
  if (!date) throw new Error(`Missing required "date" (YYYY-MM-DD) in ${relPath}.`);
  if (!ALLOWED_ARTICLE_CATEGORIES.has(category)) {
    throw new Error(`Invalid "category" ("${category}") in ${relPath}. Allowed: ${Array.from(ALLOWED_ARTICLE_CATEGORIES).join(', ')}.`);
  }

  const rawCover = String(fm.coverImage || '').trim();
  const coverImage = rawCover ? sanitizeImageUrl(rawCover, '../../../') : '';
  if (rawCover && !coverImage) {
    throw new Error(`Unsafe "coverImage" ("${rawCover}") in ${relPath}. Use https:// or a relative image path.`);
  }

  const tags = normalizeStringArray(fm.tags);
  const relatedProjects = normalizeStringArray(fm.relatedProjects);
  const relatedLabs = normalizeStringArray(fm.relatedLabs);
  const references = normalizeReferences(fm.references, relPath);
  const readingTime = estimateReadingTime(content);
  const { html: bodyHtml, toc } = renderSafeMarkdown(content, language);

  const contentId = String(fm.contentId || slug).trim().toLowerCase();
  const translationState = String(fm.translationState || '').trim().toLowerCase();
  const sourceLang = String(fm.sourceLang || '').trim().toLowerCase();
  const translationReviewed = fm.translationReviewed === true;

  return {
    contentId,
    slug,
    language,
    sourceLang,
    translationState,
    translationReviewed,
    title,
    description,
    author,
    date,
    updated,
    category,
    tags,
    status: CONTENT_STATUS.PUBLISHED,
    coverImage,
    coverImageRaw: rawCover,
    relatedProjects,
    relatedLabs,
    references,
    readingTime,
    toc,
    bodyHtml,
    sourceFile: relPath,
    urlPath: `${language}/blog/${slug}/`,
  };
}

/**
 * Discover, validate, deduplicate, and deterministically sort all published blog articles.
 */
export function collectPublishedArticles() {
  const candidateFiles = collectMarkdownFiles(ARTICLES_CONTENT_DIR);
  const articles = [];
  /** @type {Map<string, string>} */
  const seenKeys = new Map();

  for (const filePath of candidateFiles) {
    const parsed = parseArticleFile(filePath);
    if (!parsed) continue;
    const key = `${parsed.language}/blog/${parsed.slug}`;
    if (seenKeys.has(key)) {
      throw new Error(`Duplicate article output path "${key}" found in "${parsed.sourceFile}" and "${seenKeys.get(key)}".`);
    }
    seenKeys.set(key, parsed.sourceFile);
    articles.push(parsed);
  }

  articles.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.slug !== b.slug) return a.slug.localeCompare(b.slug);
    return a.language.localeCompare(b.language);
  });

  return articles;
}

/**
 * Build standalone HTML for a single published blog article.
 * @param {Record<string, any>} article
 * @param {string[]} siblingLangs
 * @param {{ prev: { title: string, href: string } | null, next: { title: string, href: string } | null }} pager
 * @param {Record<string, any>} registries
 * @param {string} siteBaseUrl
 * @returns {string}
 */
export function buildArticleHtmlPage(article, siblingLangs, pager, registries, siteBaseUrl) {
  const lang = article.language;
  const dicts = /** @type {Record<string, any>} */ (I18N_DICTS);
  const copyMap = /** @type {Record<string, any>} */ (DETAIL_UI_COPY);
  const dict = dicts[lang] || dicts.en;
  const ui = copyMap[lang] || copyMap.en;
  const categoryLabel = getByPath(dict, `blog.categories.${article.category}`) || article.category;
  const langQuery = lang === 'en' ? '' : `?lang=${lang}`;

  const tocMarkup = renderTocHtml(article.toc, ui.tocHeading);
  const coverMarkup = article.coverImage
    ? `<figure class="article-cover"><img src="${escapeHtml(article.coverImage)}" alt="${escapeHtml(article.title)}"${formatImageDimensionAttrs(article.coverImage)} loading="eager" decoding="async" fetchpriority="high" /></figure>`
    : '';
  const tagsMarkup =
    article.tags.length > 0
      ? `<div class="tech-badges article-tags">${article.tags
          .map((/** @type {string} */ tag) => `<span class="tech-badge">${escapeHtml(tag)}</span>`)
          .join('')}</div>`
      : '';
  const updatedMeta =
    article.updated && article.updated !== article.date
      ? `<span class="article-meta-sep" aria-hidden="true">·</span><span>${escapeHtml(ui.updatedLabel)} <time datetime="${escapeHtml(article.updated)}">${escapeHtml(article.updated)}</time></span>`
      : '';

  const mainContentHtml = `        <article class="section directory-section article-page">
          <div class="container article-container">
            <nav class="page-breadcrumb" data-i18n-aria="pages.breadcrumbsLabel" aria-label="Breadcrumb navigation">
              <a href="../../../${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.backToHome)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <a href="../../../blog/${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.blogBreadcrumb)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <span class="breadcrumb-current" aria-current="page">${escapeHtml(article.title)}</span>
            </nav>

            <header class="article-header">
              <p class="section-kicker">${escapeHtml(categoryLabel)}</p>
              <h1 class="article-page-title">${escapeHtml(article.title)}</h1>
              <p class="article-page-lead">${escapeHtml(article.description)}</p>

              <div class="article-byline">
                <span>${escapeHtml(ui.authorLabel)}: <strong>${escapeHtml(article.author)}</strong></span>
                <span class="article-meta-sep" aria-hidden="true">·</span>
                <span>${escapeHtml(ui.publishedLabel)} <time datetime="${escapeHtml(article.date)}">${escapeHtml(article.date)}</time></span>
                ${updatedMeta}
                <span class="article-meta-sep" aria-hidden="true">·</span>
                <span>${escapeHtml(article.readingTime)} ${escapeHtml(ui.readingTimeSuffix)}</span>
              </div>

              ${tagsMarkup}
              ${renderSiblingLangsBlock('blog', article.slug, lang, siblingLangs, ui)}

              <div class="article-toolbar">
                <button type="button" class="btn btn-secondary btn-sm share-trigger-btn">${escapeHtml(ui.shareArticle)}</button>
                <button type="button" id="article-copy-url-btn" class="btn btn-ghost btn-sm">${escapeHtml(ui.copyLink)}</button>
              </div>
            </header>

            ${renderTranslationNoticesBlock(article, lang, dict)}
            ${coverMarkup}
            ${tocMarkup}

            <div class="article-prose">
${article.bodyHtml}
            </div>

            ${renderRelatedProjectsBlock(article.relatedProjects, lang, registries, ui)}
            ${renderRelatedLabsBlock(article.relatedLabs, lang, registries, ui)}
            ${renderReferencesBlock(article.references, ui)}

            ${renderPrevNextHtml({
              prevItem: pager.prev,
              nextItem: pager.next,
              prevLabel: ui.previousLabel,
              nextLabel: ui.nextLabel,
              allHref: `../../../blog/${langQuery}`,
              allLabel: ui.allArticlesCta,
            })}
          </div>
        </article>`;

  const socialImage = resolveSocialImage(article.coverImageRaw, siteBaseUrl, article.title);
  const jsonLd = buildArticleJsonLd(article, siteBaseUrl, socialImage.url, ui);

  return renderStandaloneShellHtml({
    lang,
    contentType: 'blog',
    slug: article.slug,
    contentId: article.contentId,
    translationState: article.translationState,
    sourceLang: article.sourceLang,
    availableLangs: siblingLangs,
    pageTitle: article.title,
    metaDescription: article.description,
    author: article.author,
    ogType: 'article',
    extraHeadMeta: [
      `  <meta property="article:published_time" content="${escapeHtml(article.date)}" />`,
      `  <meta property="article:modified_time" content="${escapeHtml(article.updated)}" />`,
    ].join('\n'),
    activeNav: 'blog',
    mainContentHtml,
    shareTitle: article.title,
    baseUrl: siteBaseUrl,
    socialImage,
    jsonLd,
    includeRss: true,
  });
}
