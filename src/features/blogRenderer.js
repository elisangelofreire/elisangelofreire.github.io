import articlesData from '../data/articles.json';
import generatedManifest from '../data/generated/articles-manifest.json';
import { clearNode, el, pickLocale } from '../utils/safeDom.js';

/**
 * Returns published Markdown articles from the build-generated manifest,
 * sorted newest-first by date.
 */
export function getPublishedArticles() {
  const fromManifest = Array.isArray(generatedManifest?.articles) ? generatedManifest.articles : [];
  return [...fromManifest].sort((a, b) => {
    const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return String(a.slug || '').localeCompare(String(b.slug || ''));
  });
}

/**
 * Deduplicates multilingual versions of the same article slug for display,
 * preferring the active UI language (`lang`), then English, then first available.
 */
function selectDisplayArticles(allPublished, lang) {
  const bySlug = new Map();
  for (const item of allPublished) {
    if (!item || !item.slug) continue;
    const existing = bySlug.get(item.slug);
    if (!existing) {
      bySlug.set(item.slug, item);
      continue;
    }
    if (item.language === lang) {
      bySlug.set(item.slug, item);
    } else if (existing.language !== lang && item.language === 'en') {
      bySlug.set(item.slug, item);
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => {
    const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return String(a.slug || '').localeCompare(String(b.slug || ''));
  });
}

function renderPlannedTopics(contentWrap, lang, t, headingLevel = 3) {
  const plannedTopics = articlesData.plannedTopics || [];
  if (plannedTopics.length === 0) return;

  const sectionTag = headingLevel === 2 ? 'h2' : 'h3';
  const cardTag = headingLevel === 2 ? 'h3' : 'h4';

  const plannedHeading = el(sectionTag, 'subsection-title', t('blog.plannedHeading'));
  plannedHeading.classList.add('planned-topics-heading');
  contentWrap.appendChild(plannedHeading);

  const grid = el('div', 'articles-grid');
  plannedTopics.forEach((topic) => {
    const card = el('article', 'article-card article-card--planned');
    const metaRow = el('div', 'project-meta-row');
    metaRow.appendChild(el('span', 'article-meta', t(`blog.categories.${topic.category}`) || topic.category));
    metaRow.appendChild(el('span', 'status-badge status-badge--planned', t('portfolio.statuses.planned')));
    card.appendChild(metaRow);

    card.appendChild(el(cardTag, 'article-title', pickLocale(topic.title, lang)));
    card.appendChild(el('p', 'article-desc', pickLocale(topic.description, lang)));

    if (Array.isArray(topic.tags) && topic.tags.length > 0) {
      const tags = el('div', 'tech-badges');
      topic.tags.forEach((tag) => tags.appendChild(el('span', 'tech-badge', tag)));
      card.appendChild(tags);
    }

    grid.appendChild(card);
  });
  contentWrap.appendChild(grid);
}

/**
 * Renders the Technical Blog section on both the homepage (`limit: 3`, `basePrefix: './'`)
 * and the standalone `/blog/` directory (`limit: null`, `basePrefix: '../'`).
 * Preserves existing categories and planned topics.
 */
export function renderBlogSection(
  state,
  ctx,
  { limit = null, basePrefix = './', headingLevel = 3, announce = false, focusFilterId = null } = {}
) {
  const { getLang, t } = ctx;
  const lang = getLang();
  const titleTag = headingLevel === 2 ? 'h2' : 'h3';
  const tabsWrap = document.getElementById('blog-category-tabs');
  const contentWrap = document.getElementById('blog-content');
  if (!tabsWrap || !contentWrap) return;

  clearNode(tabsWrap);
  clearNode(contentWrap);

  const published = selectDisplayArticles(getPublishedArticles(), lang);

  if (published.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el(titleTag, 'empty-editorial-title', t('blog.emptyTitle')));
    empty.appendChild(el('p', 'empty-editorial-body', t('blog.emptyBody')));
    contentWrap.appendChild(empty);
    renderPlannedTopics(contentWrap, lang, t, headingLevel);
    return;
  }

  const activeCategories = (articlesData.categories || []).filter((catId) =>
    published.some((article) => article.category === catId)
  );
  if (state.blogCategory !== 'all' && !activeCategories.includes(state.blogCategory)) {
    state.blogCategory = 'all';
  }

  const tabs = [
    { id: 'all', label: t('blog.allCategories') },
    ...activeCategories.map((catId) => ({ id: catId, label: t(`blog.categories.${catId}`) || catId })),
  ];
  tabs.forEach((tab) => {
    const btn = el('button', 'filter-tab', tab.label);
    btn.type = 'button';
    btn.setAttribute('data-filter-id', tab.id);
    const isActive = state.blogCategory === tab.id;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      state.blogCategory = tab.id;
      renderBlogSection(state, ctx, { limit, basePrefix, headingLevel, announce: true, focusFilterId: tab.id });
    });
    tabsWrap.appendChild(btn);
  });

  if (focusFilterId) {
    const targetBtn = Array.from(tabsWrap.querySelectorAll('button[data-filter-id]')).find(
      (node) => node.getAttribute('data-filter-id') === focusFilterId
    );
    if (targetBtn instanceof HTMLElement) targetBtn.focus();
  }

  const filtered = published.filter(
    (article) => state.blogCategory === 'all' || article.category === state.blogCategory
  );
  const visible = typeof limit === 'number' && limit > 0 ? filtered.slice(0, limit) : filtered;

  const statusNode = document.getElementById('blog-results-status');
  if (statusNode && announce) {
    const template = visible.length === 1 ? t('a11y.resultsArticlesSingle') : t('a11y.resultsArticles');
    statusNode.textContent = String(template || '').replace('{count}', String(visible.length));
  }

  const grid = el('div', 'articles-grid');

  visible.forEach((article) => {
    const card = el('article', 'article-card');
    const metaRow = el('div', 'project-meta-row');
    const catLabel = t(`blog.categories.${article.category}`) || article.category;
    const metaText = `${catLabel} · ${article.date || ''} · ${article.readingTime || 1} ${t('blog.readingTime')}`;
    metaRow.appendChild(el('p', 'article-meta', metaText));
    if (article.language && article.language !== lang) {
      metaRow.appendChild(el('span', 'tech-badge', article.language.toUpperCase()));
    }
    card.appendChild(metaRow);

    const articleHref = `${basePrefix}${article.urlPath}`;

    const titleEl = el(titleTag, 'article-title');
    const titleLink = el('a', 'article-title-link', article.title);
    titleLink.href = articleHref;
    titleEl.appendChild(titleLink);
    card.appendChild(titleEl);

    card.appendChild(el('p', 'article-desc', article.description));

    if (Array.isArray(article.tags) && article.tags.length > 0) {
      const tags = el('div', 'tech-badges');
      article.tags.forEach((tag) => tags.appendChild(el('span', 'tech-badge', tag)));
      card.appendChild(tags);
    }

    const readLink = el('a', 'project-action-link article-read-link', t('blog.readArticle'));
    readLink.href = articleHref;
    card.appendChild(readLink);

    grid.appendChild(card);
  });

  contentWrap.appendChild(grid);

  // Preserve planned topics below published articles on the standalone /blog/ directory
  if (limit === null) {
    renderPlannedTopics(contentWrap, lang, t, headingLevel);
  }
}
