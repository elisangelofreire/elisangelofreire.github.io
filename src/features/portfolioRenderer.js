import { buildGitHubRepoUrl } from '../config/site.config.js';
import projectsData from '../data/projects.json';
import projectsManifest from '../data/generated/projects-manifest.json';
import { clearNode, el, pickLocale, safeExternalLink } from '../utils/safeDom.js';
import { syncExternalLinkHints } from '../shared/i18n.js';
import { getStatusBadgeClass } from './statusBadge.js';

function getManifestProjectEntry(projectIdOrSlug) {
  const needle = String(projectIdOrSlug || '').toLowerCase();
  return (
    (projectsManifest.projects || []).find(
      (item) => String(item.id || '').toLowerCase() === needle || String(item.slug || '').toLowerCase() === needle
    ) || null
  );
}

function resolveProjectDetailHref(project, lang, basePrefix = './') {
  const entry = getManifestProjectEntry(project.id || project.slug);
  if (!entry || !entry.urls) return '';
  const urlPath = entry.urls[lang] || entry.urls.en || Object.values(entry.urls)[0] || '';
  return urlPath ? `${basePrefix}${urlPath}` : '';
}

export function getPublishedProjects() {
  const baseJson = (projectsData.projects || []).filter((item) => item.published === true);
  const seenIds = new Set(baseJson.map((p) => String(p.id || '').toLowerCase()));

  const markdownOnly = (projectsManifest.projects || [])
    .filter((entry) => entry.sourceType === 'markdown' && !seenIds.has(String(entry.id || '').toLowerCase()))
    .map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      repository: entry.repository || entry.slug,
      displayName: entry.titles || {},
      shortDescription: entry.descriptions || {},
      categories: entry.categories || [],
      technologies: entry.technologies || [],
      type: entry.type || 'case-study',
      status: entry.status || 'completed',
      featured: entry.featured === true,
      published: true,
      updatedAt: entry.updatedAt || '',
      year: entry.year || null,
      attribution: entry.attribution || {},
      liveDemoUrl: entry.liveDemoUrl || '',
      githubUrl: entry.githubUrl || '',
      caseStudy: { overview: entry.descriptions || {} },
    }));

  return [...baseJson, ...markdownOnly];
}

export function createProjectCard(project, ctx) {
  const { getLang, t, onOpenCaseStudy, basePrefix = './', headingTag = 'h3' } = ctx;
  const lang = getLang();
  const card = el('article', 'project-card');

  const banner = el('div', 'project-card-banner');
  banner.appendChild(el('span', 'project-banner-repo', project.repository));
  banner.appendChild(el('span', 'project-banner-year', project.updatedAt || String(project.year || '')));
  card.appendChild(banner);

  const body = el('div', 'project-card-body');

  const metaRow = el('div', 'project-meta-row');
  metaRow.appendChild(el('span', 'project-type-label', t(`portfolio.types.${project.type}`) || project.type));
  metaRow.appendChild(el('span', getStatusBadgeClass(project.status), t(`portfolio.statuses.${project.status}`) || project.status));
  body.appendChild(metaRow);

  body.appendChild(el(headingTag, 'project-title', pickLocale(project.displayName, lang)));
  body.appendChild(el('p', 'project-desc', pickLocale(project.shortDescription, lang)));

  const attribution = pickLocale(project.attribution, lang);
  if (attribution) {
    body.appendChild(el('p', 'project-attribution', attribution));
  }

  if (Array.isArray(project.technologies) && project.technologies.length > 0) {
    const techList = el('div', 'tech-badges');
    project.technologies.forEach((tech) => {
      techList.appendChild(el('span', 'tech-badge', tech));
    });
    body.appendChild(techList);
  }

  if (project.updatedAt) {
    body.appendChild(el('p', 'project-updated', `${t('portfolio.card.updated')}: ${project.updatedAt}`));
  }

  const linksRow = el('div', 'project-card-links');

  const detailHref = resolveProjectDetailHref(project, lang, basePrefix);
  if (detailHref) {
    const viewCaseLink = el('a', 'project-action-link project-action-link--primary', t('portfolio.card.viewCaseStudy') || 'View Case Study →');
    viewCaseLink.href = detailHref;
    linksRow.appendChild(viewCaseLink);
  }

  const caseBtn = el('button', 'project-action-link', t('portfolio.card.quickView') || t('portfolio.card.caseStudy'));
  caseBtn.type = 'button';
  caseBtn.addEventListener('click', () => onOpenCaseStudy(project));
  linksRow.appendChild(caseBtn);

  const repoUrl = project.githubUrl || (project.repository ? buildGitHubRepoUrl(project.repository) : '');
  const repoLink = safeExternalLink(repoUrl, t('portfolio.card.github'), 'project-action-link');
  if (repoLink) linksRow.appendChild(repoLink);

  if (project.liveDemoUrl) {
    const demoLink = safeExternalLink(project.liveDemoUrl, t('portfolio.card.liveDemo'), 'project-action-link');
    if (demoLink) linksRow.appendChild(demoLink);
  }

  body.appendChild(linksRow);
  card.appendChild(body);
  return card;
}

function populateSelectOptions(selectId, defaultLabel, values, currentValue, labelFormatter = (v) => v) {
  const select = document.getElementById(selectId);
  if (!(select instanceof HTMLSelectElement)) return;
  clearNode(select);

  const defaultOpt = document.createElement('option');
  defaultOpt.value = 'all';
  defaultOpt.textContent = defaultLabel;
  select.appendChild(defaultOpt);

  values.forEach((val) => {
    const opt = document.createElement('option');
    opt.value = String(val);
    opt.textContent = labelFormatter(val);
    select.appendChild(opt);
  });

  const validValues = new Set(['all', ...values.map(String)]);
  select.value = validValues.has(String(currentValue)) ? String(currentValue) : 'all';
}

export function renderPortfolioControls(state, ctx, { focusFilterId = null } = {}) {
  const { t } = ctx;
  const published = getPublishedProjects();

  const tabsWrap = document.getElementById('portfolio-category-tabs');
  if (tabsWrap) {
    clearNode(tabsWrap);
    const tabs = [
      { id: 'all', label: t('portfolio.filters.all'), count: published.length },
      { id: 'featured', label: t('portfolio.filters.featured'), count: published.filter((p) => p.featured).length },
    ];

    (projectsData.categories || []).forEach((catId) => {
      const count = published.filter((p) => Array.isArray(p.categories) && p.categories.includes(catId)).length;
      if (count > 0) {
        tabs.push({
          id: catId,
          label: t(`portfolio.filters.${catId}`) || catId,
          count,
        });
      }
    });

    if (!tabs.some((tab) => tab.id === state.portfolioCategory)) {
      state.portfolioCategory = 'all';
    }

    tabs.forEach((tab) => {
      const btn = el('button', 'filter-tab', `${tab.label} (${tab.count})`);
      btn.type = 'button';
      btn.setAttribute('data-filter-id', tab.id);
      const isActive = state.portfolioCategory === tab.id;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
      btn.addEventListener('click', () => {
        state.portfolioCategory = tab.id;
        renderPortfolioControls(state, ctx, { focusFilterId: tab.id });
        renderPortfolioGrid(state, ctx, { announce: true });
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
  }

  const techs = Array.from(new Set(published.flatMap((p) => p.technologies || []))).sort((a, b) => a.localeCompare(b));
  const types = Array.from(new Set(published.map((p) => p.type).filter(Boolean)));
  const statuses = Array.from(new Set(published.map((p) => p.status).filter(Boolean)));
  const years = Array.from(new Set(published.map((p) => p.year).filter(Boolean))).sort((a, b) => b - a);

  populateSelectOptions('filter-tech', t('portfolio.controls.allTechnologies'), techs, state.portfolioTech);
  populateSelectOptions(
    'filter-type',
    t('portfolio.controls.allTypes'),
    types,
    state.portfolioType,
    (v) => t(`portfolio.types.${v}`) || v
  );
  populateSelectOptions(
    'filter-status',
    t('portfolio.controls.allStatuses'),
    statuses,
    state.portfolioStatus,
    (v) => t(`portfolio.statuses.${v}`) || v
  );
  populateSelectOptions('filter-year', t('portfolio.controls.allYears'), years, state.portfolioYear, String);

  const sortSelect = document.getElementById('sort-projects');
  if (sortSelect instanceof HTMLSelectElement) {
    clearNode(sortSelect);
    const sortOptions = [
      { value: 'featured', label: t('portfolio.controls.sortFeatured') },
      { value: 'recent', label: t('portfolio.controls.sortRecent') },
      { value: 'oldest', label: t('portfolio.controls.sortOldest') },
      { value: 'alpha', label: t('portfolio.controls.sortAlpha') },
    ];
    sortOptions.forEach((optData) => {
      const opt = document.createElement('option');
      opt.value = optData.value;
      opt.textContent = optData.label;
      sortSelect.appendChild(opt);
    });
    sortSelect.value = state.portfolioSort;
  }
}

export function renderPortfolioGrid(state, ctx, { announce = false } = {}) {
  const { getLang, t } = ctx;
  const lang = getLang();
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;
  clearNode(grid);

  let list = getPublishedProjects();

  if (state.portfolioCategory === 'featured') {
    list = list.filter((p) => p.featured === true);
  } else if (state.portfolioCategory !== 'all') {
    list = list.filter((p) => Array.isArray(p.categories) && p.categories.includes(state.portfolioCategory));
  }

  if (state.portfolioTech !== 'all') {
    list = list.filter((p) => Array.isArray(p.technologies) && p.technologies.includes(state.portfolioTech));
  }

  if (state.portfolioType !== 'all') {
    list = list.filter((p) => p.type === state.portfolioType);
  }

  if (state.portfolioStatus !== 'all') {
    list = list.filter((p) => p.status === state.portfolioStatus);
  }

  if (state.portfolioYear !== 'all') {
    list = list.filter((p) => String(p.year) === String(state.portfolioYear));
  }

  list = [...list].sort((a, b) => {
    if (state.portfolioSort === 'featured') {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    }
    if (state.portfolioSort === 'recent') {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    }
    if (state.portfolioSort === 'oldest') {
      return String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''));
    }
    return pickLocale(a.displayName, lang).localeCompare(pickLocale(b.displayName, lang));
  });

  const statusNode = document.getElementById('portfolio-results-status');
  if (statusNode && announce) {
    const template = list.length === 1 ? t('a11y.resultsProjectsSingle') : t('a11y.resultsProjects');
    statusNode.textContent = String(template || '').replace('{count}', String(list.length));
  }

  if (list.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('p', 'empty-editorial-body', t('portfolio.emptyState')));
    const resetBtn = el('button', 'btn btn-secondary btn-xs', t('portfolio.controls.reset'));
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      state.portfolioCategory = 'all';
      state.portfolioTech = 'all';
      state.portfolioType = 'all';
      state.portfolioStatus = 'all';
      state.portfolioYear = 'all';
      renderPortfolioControls(state, ctx, { focusFilterId: 'all' });
      renderPortfolioGrid(state, ctx, { announce: true });
      syncExternalLinkHints(t);
    });
    empty.appendChild(resetBtn);
    grid.appendChild(empty);
    return;
  }

  list.forEach((project) => {
    grid.appendChild(createProjectCard(project, ctx));
  });
}

export function renderPlannedRoadmap(ctx) {
  const { getLang, t, roadmapHeadingTag = 'h4' } = ctx;
  const lang = getLang();
  const grid = document.getElementById('planned-roadmap-grid');
  if (!grid) return;
  clearNode(grid);

  (projectsData.plannedRoadmap || []).forEach((item) => {
    const card = el('article', 'planned-item');
    const top = el('div', 'planned-item-top');
    top.appendChild(el(roadmapHeadingTag, 'planned-item-title', pickLocale(item.displayName, lang)));
    top.appendChild(el('span', getStatusBadgeClass(item.status), t(`portfolio.statuses.${item.status}`) || item.status));
    card.appendChild(top);

    if (Array.isArray(item.technologies) && item.technologies.length > 0) {
      const badges = el('div', 'tech-badges');
      item.technologies.forEach((tech) => badges.appendChild(el('span', 'tech-badge', tech)));
      card.appendChild(badges);
    }

    grid.appendChild(card);
  });
}

export function openProjectCaseStudy(project, ctx) {
  const { getLang, t, openModal } = ctx;
  const lang = getLang();
  const metaNode = document.getElementById('project-modal-meta');
  const titleNode = document.getElementById('project-modal-title');
  const bodyNode = document.getElementById('project-modal-body');
  const linksNode = document.getElementById('project-modal-links');
  if (!metaNode || !titleNode || !bodyNode || !linksNode) return;

  metaNode.textContent = `${project.repository} · ${t(`portfolio.types.${project.type}`) || project.type} · ${t('portfolio.card.updated')}: ${project.updatedAt}`;
  titleNode.textContent = pickLocale(project.displayName, lang);

  clearNode(bodyNode);
  clearNode(linksNode);

  const cs = project.caseStudy || {};

  const appendTextSection = (headingKey, value) => {
    const resolved = pickLocale(value, lang);
    if (!resolved) return;
    const sec = el('div', 'case-section');
    sec.appendChild(el('h3', '', t(`portfolio.caseStudy.${headingKey}`)));
    sec.appendChild(el('p', '', resolved));
    bodyNode.appendChild(sec);
  };

  const appendListSection = (headingKey, listObj) => {
    const items = pickLocale(listObj, lang);
    if (!Array.isArray(items) || items.length === 0) return;
    const sec = el('div', 'case-section');
    sec.appendChild(el('h3', '', t(`portfolio.caseStudy.${headingKey}`)));
    const ul = el('ul');
    items.forEach((entry) => ul.appendChild(el('li', '', entry)));
    sec.appendChild(ul);
    bodyNode.appendChild(sec);
  };

  appendTextSection('overview', cs.overview || project.shortDescription);
  appendTextSection('problemStatement', cs.problemStatement);
  appendListSection('learningObjectives', cs.learningObjectives);

  if (Array.isArray(project.technologies) && project.technologies.length > 0) {
    const techSec = el('div', 'case-section');
    techSec.appendChild(el('h3', '', t('portfolio.caseStudy.technologies')));
    const badges = el('div', 'tech-badges');
    project.technologies.forEach((tech) => badges.appendChild(el('span', 'tech-badge', tech)));
    techSec.appendChild(badges);
    bodyNode.appendChild(techSec);
  }

  appendTextSection('architecture', cs.architecture);
  appendTextSection('implementation', cs.implementation);
  appendTextSection('securityConsiderations', cs.securityConsiderations);
  appendTextSection('testing', cs.testing);
  appendTextSection('resultsAndEvidence', cs.resultsAndEvidence);
  appendTextSection('challenges', cs.challenges);
  appendTextSection('lessonsLearned', cs.lessonsLearned);
  appendTextSection('futureImprovements', cs.futureImprovements);

  const detailHref = resolveProjectDetailHref(project, lang, ctx.basePrefix || './');
  if (detailHref) {
    const fullCaseLink = el('a', 'btn btn-primary btn-sm', t('portfolio.card.viewCaseStudy') || 'View Case Study →');
    fullCaseLink.href = detailHref;
    linksNode.appendChild(fullCaseLink);
  }

  const repoUrl = project.githubUrl || (project.repository ? buildGitHubRepoUrl(project.repository) : '');
  if (repoUrl) {
    const repoSec = el('div', 'case-section');
    repoSec.appendChild(el('h3', '', t('portfolio.caseStudy.repository')));
    const link = safeExternalLink(repoUrl, repoUrl, 'contact-link mono');
    if (link) repoSec.appendChild(link);
    bodyNode.appendChild(repoSec);

    const footerRepoBtn = safeExternalLink(
      repoUrl,
      t('portfolio.card.github'),
      detailHref ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'
    );
    if (footerRepoBtn) linksNode.appendChild(footerRepoBtn);
  }

  if (project.liveDemoUrl) {
    const footerDemoBtn = safeExternalLink(project.liveDemoUrl, t('portfolio.card.liveDemo'), 'btn btn-secondary btn-sm');
    if (footerDemoBtn) linksNode.appendChild(footerDemoBtn);
  }

  const verificationNote = pickLocale(cs.verificationNote, lang);
  if (verificationNote) {
    const verifyBox = el('div', 'case-verify-box');
    verifyBox.appendChild(el('strong', '', `${t('portfolio.caseStudy.verificationNote')}: `));
    verifyBox.appendChild(document.createTextNode(verificationNote));
    bodyNode.appendChild(verifyBox);
  }

  syncExternalLinkHints(t);
  openModal('project-modal');
}

export function bindPortfolioFilterEvents(state, onUpdate) {
  document.getElementById('filter-tech')?.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) {
      state.portfolioTech = e.target.value;
      onUpdate();
    }
  });
  document.getElementById('filter-type')?.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) {
      state.portfolioType = e.target.value;
      onUpdate();
    }
  });
  document.getElementById('filter-status')?.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) {
      state.portfolioStatus = e.target.value;
      onUpdate();
    }
  });
  document.getElementById('filter-year')?.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) {
      state.portfolioYear = e.target.value;
      onUpdate();
    }
  });
  document.getElementById('sort-projects')?.addEventListener('change', (e) => {
    if (e.target instanceof HTMLSelectElement) {
      state.portfolioSort = e.target.value;
      onUpdate();
    }
  });
}
