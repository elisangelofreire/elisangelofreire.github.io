import labsData from '../data/labs.json';
import labsManifest from '../data/generated/labs-manifest.json';
import skillsData from '../data/skills.json';
import { clearNode, el, pickLocale, safeExternalLink } from '../utils/safeDom.js';
import { syncExternalLinkHints } from '../shared/i18n.js';
import { getStatusBadgeClass } from './statusBadge.js';

function getManifestLabEntry(labIdOrSlug) {
  const needle = String(labIdOrSlug || '').toLowerCase();
  return (
    (labsManifest.labs || []).find(
      (item) => String(item.id || '').toLowerCase() === needle || String(item.slug || '').toLowerCase() === needle
    ) || null
  );
}

function resolveLabDetailHref(lab, lang, basePrefix = './') {
  const entry = getManifestLabEntry(lab.id || lab.slug);
  if (!entry || !entry.urls) return '';
  const urlPath = entry.urls[lang] || entry.urls.en || Object.values(entry.urls)[0] || '';
  return urlPath ? `${basePrefix}${urlPath}` : '';
}

/**
 * @typedef {Object} LabItem
 * @property {string} id
 * @property {string} [slug]
 * @property {Record<string, string>} title
 * @property {string} category
 * @property {string[]} [additionalCategories]
 * @property {string} [date]
 * @property {string} status
 * @property {boolean} published
 * @property {Record<string, string>} [difficulty]
 * @property {Record<string, string>} [estimatedDuration]
 * @property {string} [environment]
 * @property {string[]} [tools]
 * @property {Record<string, string[]>} [learningObjectives]
 * @property {Record<string, string>} [implementation]
 * @property {Record<string, string>} [evidence]
 * @property {Record<string, string>} [results]
 * @property {Record<string, string>} [lessonsLearned]
 * @property {string[]} [relatedSkills]
 * @property {string} [githubUrl]
 */

/** @returns {LabItem[]} */
export function getPublishedLabs() {
  /** @type {LabItem[]} */
  const baseJson = (labsData.labs || []).filter((item) => item.published === true);
  const seenIds = new Set(baseJson.map((l) => String(l.id || '').toLowerCase()));

  /** @type {LabItem[]} */
  const markdownOnly = (labsManifest.labs || [])
    .filter((entry) => entry.sourceType === 'markdown' && !seenIds.has(String(entry.id || '').toLowerCase()))
    .map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      title: entry.titles || {},
      category: entry.category || 'soc-operations',
      additionalCategories: entry.additionalCategories || [],
      date: entry.date || '',
      status: entry.status || 'in-progress',
      published: true,
      difficulty: entry.difficulty || {},
      estimatedDuration: entry.estimatedDuration || {},
      environment: entry.environment || '',
      tools: entry.tools || [],
      implementation: entry.descriptions || {},
      githubUrl: entry.githubUrl || '',
    }));

  return [...baseJson, ...markdownOnly];
}

function resolveSkillName(skillId, lang) {
  for (const cat of skillsData.categories || []) {
    const match = (cat.skills || []).find((s) => s.id === skillId);
    if (match) return pickLocale(match.name, lang);
  }
  return skillId;
}

function labMatchesCategory(lab, catId) {
  if (catId === 'all') return true;
  if (lab.category === catId) return true;
  return Array.isArray(lab.additionalCategories) && lab.additionalCategories.includes(catId);
}

export function renderLabsSection(state, ctx, { announce = false, focusFilterId = null } = {}) {
  const { getLang, t, basePrefix = './', headingLevel = 3 } = ctx;
  const lang = getLang();
  const titleTag = headingLevel === 2 ? 'h2' : 'h3';
  const subTag = headingLevel === 2 ? 'h3' : 'h4';
  const tabsWrap = document.getElementById('labs-category-tabs');
  const listWrap = document.getElementById('labs-list');
  if (!tabsWrap || !listWrap) return;

  const publishedLabs = getPublishedLabs();
  clearNode(tabsWrap);
  clearNode(listWrap);

  const activeCategories = (labsData.categories || []).filter((catId) =>
    publishedLabs.some((lab) => labMatchesCategory(lab, catId))
  );

  if (state.labCategory !== 'all' && !activeCategories.includes(state.labCategory)) {
    state.labCategory = 'all';
  }

  const tabItems = [
    { id: 'all', label: t('labs.allCategories') },
    ...activeCategories.map((catId) => ({ id: catId, label: t(`labs.categories.${catId}`) || catId })),
  ];

  tabItems.forEach((tab) => {
    const btn = el('button', 'filter-tab', tab.label);
    btn.type = 'button';
    btn.setAttribute('data-filter-id', tab.id);
    const isActive = state.labCategory === tab.id;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      state.labCategory = tab.id;
      renderLabsSection(state, ctx, { announce: true, focusFilterId: tab.id });
      syncExternalLinkHints(t);
    });
    tabsWrap.appendChild(btn);
  });

  if (focusFilterId) {
    const targetBtn = Array.from(tabsWrap.querySelectorAll('button[data-filter-id]')).find(
      (node) => node.getAttribute('data-filter-id') === focusFilterId
    );
    if (targetBtn instanceof HTMLElement) targetBtn.focus();
  }

  const filtered = publishedLabs.filter((lab) => labMatchesCategory(lab, state.labCategory));

  const statusNode = document.getElementById('labs-results-status');
  if (statusNode && announce) {
    const template = filtered.length === 1 ? t('a11y.resultsLabsSingle') : t('a11y.resultsLabs');
    statusNode.textContent = String(template || '').replace('{count}', String(filtered.length));
  }

  if (filtered.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('p', 'empty-editorial-body', t('labs.emptyState')));
    listWrap.appendChild(empty);
    return;
  }

  filtered.forEach((lab) => {
    const card = el('article', 'lab-card');

    const head = el('div', 'lab-card-head');
    const titleWrap = el('div');
    titleWrap.appendChild(el('p', 'lab-id', `${lab.id} · ${t(`labs.categories.${lab.category}`) || lab.category}`));
    titleWrap.appendChild(el(titleTag, 'lab-title', pickLocale(lab.title, lang)));
    head.appendChild(titleWrap);
    head.appendChild(el('span', getStatusBadgeClass(lab.status), t(`portfolio.statuses.${lab.status}`) || lab.status));
    card.appendChild(head);

    const metaGrid = el('dl', 'lab-meta-grid');
    const metaEntries = [
      { dt: t('labs.fields.date'), dd: lab.date },
      { dt: t('labs.fields.difficulty'), dd: pickLocale(lab.difficulty, lang) },
      { dt: t('labs.fields.duration'), dd: pickLocale(lab.estimatedDuration, lang) },
      { dt: t('labs.fields.environment'), dd: lab.environment },
    ].filter((entry) => Boolean(entry.dd));
    if (metaEntries.length > 0) {
      metaEntries.forEach((entry) => {
        const cell = el('div', 'lab-meta-cell');
        cell.appendChild(el('dt', '', entry.dt));
        cell.appendChild(el('dd', '', entry.dd));
        metaGrid.appendChild(cell);
      });
      card.appendChild(metaGrid);
    }

    const detailsGrid = el('div', 'lab-details-grid');

    const objectives = pickLocale(lab.learningObjectives, lang);
    if (Array.isArray(objectives) && objectives.length > 0) {
      const block = el('div', 'lab-detail-block');
      block.appendChild(el(subTag, '', t('labs.fields.objectives')));
      const ul = el('ul');
      objectives.forEach((item) => ul.appendChild(el('li', '', item)));
      block.appendChild(ul);
      detailsGrid.appendChild(block);
    }

    const detailPairs = [
      ['implementation', lab.implementation],
      ['evidence', lab.evidence],
      ['results', lab.results],
      ['lessons', lab.lessonsLearned],
    ];
    detailPairs.forEach(([key, val]) => {
      const text = pickLocale(val, lang);
      if (!text) return;
      const block = el('div', 'lab-detail-block');
      block.appendChild(el(subTag, '', t(`labs.fields.${key}`)));
      block.appendChild(el('p', '', text));
      detailsGrid.appendChild(block);
    });

    if (Array.isArray(lab.tools) && lab.tools.length > 0) {
      const toolsBlock = el('div', 'lab-detail-block');
      toolsBlock.appendChild(el(subTag, '', t('labs.fields.tools')));
      const badges = el('div', 'tech-badges');
      lab.tools.forEach((tool) => badges.appendChild(el('span', 'tech-badge', tool)));
      toolsBlock.appendChild(badges);
      detailsGrid.appendChild(toolsBlock);
    }

    if (Array.isArray(lab.relatedSkills) && lab.relatedSkills.length > 0) {
      const skillsBlock = el('div', 'lab-detail-block');
      skillsBlock.appendChild(el(subTag, '', t('labs.fields.relatedSkills')));
      const skillNames = lab.relatedSkills.map((id) => resolveSkillName(id, lang)).join(' · ');
      skillsBlock.appendChild(el('p', '', skillNames));
      detailsGrid.appendChild(skillsBlock);
    }

    card.appendChild(detailsGrid);

    const actionsRow = el('div', 'lab-card-actions');
    const detailHref = resolveLabDetailHref(lab, lang, basePrefix);
    if (detailHref) {
      const viewLabLink = el('a', 'btn btn-secondary btn-sm', t('labs.fields.viewLab') || 'View Lab →');
      viewLabLink.href = detailHref;
      actionsRow.appendChild(viewLabLink);
    }

    if (lab.githubUrl) {
      const repoLink = safeExternalLink(lab.githubUrl, t('labs.fields.github'), 'inline-link');
      if (repoLink) {
        actionsRow.appendChild(repoLink);
      }
    }

    if (actionsRow.childElementCount > 0) {
      card.appendChild(actionsRow);
    }

    listWrap.appendChild(card);
  });
}
