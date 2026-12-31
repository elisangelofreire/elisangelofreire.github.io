import { SITE_CONFIG } from '../config/site.config.js';
import projectsData from '../data/projects.json';
import labsData from '../data/labs.json';
import skillsData from '../data/skills.json';
import certificationsData from '../data/certifications.json';
import experienceData from '../data/experience.json';
import timelineData from '../data/timeline.json';

import { clearNode, el, pickLocale } from '../utils/safeDom.js';
import { syncExternalLinkHints } from '../shared/i18n.js';
import {
  createCertificateCard,
  createExternalCertificateLink,
} from './certificateRenderer.js';
import { getStatusBadgeClass } from './statusBadge.js';
import { createProjectCard, getPublishedProjects } from './portfolioRenderer.js';
import { getPublishedLabs } from './labsRenderer.js';
import { getPublishedArticles } from './blogRenderer.js';

function getPublishedCertificates() {
  return (certificationsData.certificates || []).filter((item) => item.published === true);
}

/** @param {string} certId */
function findCertificateById(certId) {
  if (!certId) return null;
  return (certificationsData.certificates || []).find((c) => c.id === certId) || null;
}

/**
 * @param {string} evidenceId
 * @param {string} lang
 */
function resolveEvidenceLabel(evidenceId, lang) {
  const project = (projectsData.projects || []).find((p) => p.id === evidenceId);
  if (project) return pickLocale(project.displayName, lang);

  const lab = (labsData.labs || []).find((l) => l.id === evidenceId);
  if (lab) return `${lab.id}: ${pickLocale(lab.title, lang)}`;

  const cert = findCertificateById(evidenceId);
  if (cert) return pickLocale(cert.title, lang);

  const exp = (experienceData.positions || []).find((e) => e.id === evidenceId);
  if (exp) return `${pickLocale(exp.role, lang)} (${pickLocale(exp.period, lang)})`;

  return evidenceId;
}

function getVerifiedTeachingYears() {
  const teachingPos = (experienceData.positions || []).find((pos) => pos.id === 'exp-ldr');
  if (!teachingPos) return 0;
  const periodText = pickLocale(teachingPos.period, 'en');
  const years = periodText.match(/\d{4}/g);
  if (years && years.length >= 2) {
    const span = Number(years[1]) - Number(years[0]);
    return span >= 9 ? 9 : Math.max(0, span);
  }
  return 0;
}

/* ==========================================================================
   01. Home Section (Focus Card, Dynamic Verified Stats, Featured Repos)
   ========================================================================== */

/**
 * @param {Record<string, any>} featureCtx
 */
export function renderHomeSection(featureCtx) {
  const { t } = featureCtx;

  const introGroup = document.getElementById('hero-intro-group');
  if (introGroup) {
    clearNode(introGroup);
    const paragraphs = t('home.introParagraphs');
    if (Array.isArray(paragraphs)) {
      paragraphs.forEach((text) => {
        if (text) introGroup.appendChild(el('p', 'hero-intro', text));
      });
    }
  }

  const focusGroupsWrap = document.getElementById('home-focus-groups');
  if (focusGroupsWrap) {
    clearNode(focusGroupsWrap);
    const groups = t('home.focusGroups');
    if (Array.isArray(groups)) {
      groups.forEach((group) => {
        const groupEl = el('div', `focus-group focus-group--${group.id || 'learning'}`);

        const head = el('div', 'focus-group-head');
        const dot = el('span', `focus-dot focus-dot--${group.id || 'learning'}`);
        dot.setAttribute('aria-hidden', 'true');
        head.appendChild(dot);

        const heading = el('h3', 'focus-group-heading', group.heading);
        head.appendChild(heading);

        if (group.statusLabel) {
          head.appendChild(el('span', 'sr-only', ` (${group.statusLabel})`));
        }
        groupEl.appendChild(head);

        if (Array.isArray(group.items) && group.items.length > 0) {
          const ul = el('ul', 'focus-group-list');
          group.items.forEach((itemLabel) => {
            ul.appendChild(el('li', 'focus-group-item', itemLabel));
          });
          groupEl.appendChild(ul);
        }

        focusGroupsWrap.appendChild(groupEl);
      });
    }
  }

  // Verified dynamic statistics (zero-value metrics hidden, max 4 shown)
  const statsBlock = document.getElementById('home-stats-block');
  const statsGrid = document.getElementById('home-stats-grid');
  if (statsGrid) {
    clearNode(statsGrid);
    const publishedProjects = getPublishedProjects();
    const completedCyberProjectsCount = publishedProjects.filter(
      (p) =>
        p.status === 'completed' &&
        Array.isArray(p.categories) &&
        p.categories.some((c) => c !== 'web-development')
    ).length;
    const completedLabsCount = getPublishedLabs().filter((l) => l.status === 'completed').length;
    const publishedArticlesCount = getPublishedArticles().length;
    const teachingYears = getVerifiedTeachingYears();
    const publicReposCount = publishedProjects.length;
    const googleCredentialsCount = getPublishedCertificates().filter(
      (c) => c.status === 'completed' && /google/i.test(String(c.issuer || ''))
    ).length;
    const supportedLanguagesCount = Array.isArray(SITE_CONFIG.supportedLangs)
      ? SITE_CONFIG.supportedLangs.length
      : 0;

    const candidates = [
      {
        count: completedCyberProjectsCount,
        display: String(completedCyberProjectsCount),
        label: t('home.stats.completedCyberProjects'),
      },
      {
        count: completedLabsCount,
        display: String(completedLabsCount),
        label: t('home.stats.documentedLabs'),
      },
      {
        count: publishedArticlesCount,
        display: String(publishedArticlesCount),
        label: t('home.stats.publishedArticles'),
      },
      {
        count: teachingYears,
        display: `${teachingYears}+`,
        label: t('home.stats.educationYears'),
      },
      {
        count: publicReposCount,
        display: String(publicReposCount),
        label: t('home.stats.publicRepos'),
      },
      {
        count: googleCredentialsCount,
        display: String(googleCredentialsCount),
        label: t('home.stats.googleCredentials'),
      },
      {
        count: supportedLanguagesCount,
        display: String(supportedLanguagesCount),
        label: t('home.stats.languages'),
      },
    ];

    const visibleStats = candidates.filter((item) => item.count > 0 && item.label).slice(0, 4);

    if (statsBlock) {
      statsBlock.hidden = visibleStats.length === 0;
    }

    visibleStats.forEach((stat) => {
      const card = el('div', 'stat-card');
      card.appendChild(el('p', 'stat-value', stat.display));
      card.appendChild(el('p', 'stat-label', stat.label));
      statsGrid.appendChild(card);
    });
  }

  const featuredGrid = document.getElementById('featured-projects-grid');
  if (featuredGrid) {
    clearNode(featuredGrid);
    const featured = getPublishedProjects()
      .filter((p) => p.featured === true)
      .slice(0, 3);

    featured.forEach((project) => {
      featuredGrid.appendChild(createProjectCard(project, { ...featureCtx, headingTag: 'h4' }));
    });
  }
}

/* ==========================================================================
   02. About Section
   ========================================================================== */

/** @param {(key: string) => any} t */
export function renderAboutSection(t) {
  const container = document.getElementById('about-copy');
  if (!container) return;
  clearNode(container);

  const quote = el('blockquote', 'about-quote', t('about.leadQuote'));
  container.appendChild(quote);

  container.appendChild(el('p', 'about-text', t('about.introParagraph')));

  const highlightsBox = el('div', 'about-highlights');
  highlightsBox.appendChild(el('h3', 'about-highlights-heading', t('about.highlightsHeading')));

  const ul = el('ul', 'about-highlights-list');
  const highlights = t('about.highlights');
  if (Array.isArray(highlights)) {
    highlights.forEach((item) => {
      const li = el('li');
      li.appendChild(el('strong', '', `${item.label} `));
      li.appendChild(document.createTextNode(item.detail || ''));
      ul.appendChild(li);
    });
  }
  highlightsBox.appendChild(ul);
  container.appendChild(highlightsBox);

  const closing = t('about.closingParagraphs');
  if (Array.isArray(closing)) {
    closing.forEach((paragraph, index) => {
      const cls = index === closing.length - 1 ? 'about-closing-cta' : 'about-text';
      container.appendChild(el('p', cls, paragraph));
    });
  }
}

/* ==========================================================================
   03. Skills Matrix (11 Categories · Evidence-Based Levels · Zero Bars)
   ========================================================================== */

/**
 * @param {string} lang
 * @param {(key: string) => any} t
 */
export function renderSkillsSection(lang, t) {
  const grid = document.getElementById('skills-grid');
  if (!grid) return;
  clearNode(grid);

  const evidencePrefix = t('skills.evidenceLabel');

  (skillsData.categories || []).forEach((category) => {
    const card = el('article', 'skill-cat-card');
    card.appendChild(el('h3', 'skill-cat-title', t(`skills.categories.${category.id}`) || category.id));

    (category.skills || []).forEach((skill) => {
      const entry = el('div', 'skill-entry');
      const head = el('div', 'skill-entry-head');
      head.appendChild(el('span', 'skill-entry-name', pickLocale(skill.name, lang)));
      head.appendChild(el('span', 'skill-level-tag', t(`skills.levels.${skill.level}`) || skill.level));
      entry.appendChild(head);

      entry.appendChild(el('p', 'skill-entry-detail', pickLocale(skill.detail, lang)));

      if (Array.isArray(skill.evidence) && skill.evidence.length > 0) {
        const labels = skill.evidence.map((id) => resolveEvidenceLabel(id, lang)).join(' · ');
        entry.appendChild(el('p', 'skill-evidence', `${evidencePrefix} ${labels}`));
      }

      if (skill.certificateId) {
        const linkedCert = findCertificateById(skill.certificateId);
        const certLink = createExternalCertificateLink(
          linkedCert,
          t('certifications.actions.viewCertificate'),
          'inline-cert-link'
        );
        if (certLink) {
          const certRow = el('div', 'skill-cert-action');
          certRow.appendChild(certLink);
          entry.appendChild(certRow);
        }
      }

      card.appendChild(entry);
    });

    grid.appendChild(card);
  });
}

/* ==========================================================================
   06. Learning Journey Timeline
   ========================================================================== */

/**
 * @param {string} lang
 * @param {(key: string) => any} t
 */
export function renderJourneySection(lang, t) {
  const list = document.getElementById('journey-timeline');
  if (!list) return;
  clearNode(list);

  (timelineData.milestones || []).forEach((milestone) => {
    const li = el('li', 'journey-item');
    const head = el('div', 'journey-item-head');
    head.appendChild(el('span', 'journey-period', pickLocale(milestone.period, lang)));
    head.appendChild(
      el('span', getStatusBadgeClass(milestone.status), t(`portfolio.statuses.${milestone.status}`) || milestone.status)
    );
    li.appendChild(head);
    li.appendChild(el('h3', 'journey-title', pickLocale(milestone.title, lang)));
    li.appendChild(el('p', 'journey-detail', pickLocale(milestone.detail, lang)));
    list.appendChild(li);
  });
}

/* ==========================================================================
   07. Certifications & Education (Status + Category Filters)
   ========================================================================== */

/**
 * @param {{ lang: string; certTab: string; certCategory: string }} state
 * @param {(key: string) => any} t
 * @param {{ announce?: boolean; focusCategoryId?: string | null }} [options]
 */
export function renderCertificationsSection(state, t, { announce = false, focusCategoryId = null } = {}) {
  const grid = document.getElementById('certifications-grid');
  const categoryTabsWrap = document.getElementById('cert-category-tabs');
  if (!grid) return;

  const publishedCerts = getPublishedCertificates();

  /** @type {Record<string, number>} */
  const statusCounts = {
    all: publishedCerts.length,
    completed: publishedCerts.filter((c) => c.status === 'completed').length,
    'in-progress': publishedCerts.filter((c) => c.status === 'in-progress').length,
    planned: publishedCerts.filter((c) => c.status === 'planned').length,
  };

  /** @type {Record<string, string>} */
  const statusBaseLabels = {
    all: t('certifications.tabs.all'),
    completed: t('certifications.tabs.completed'),
    'in-progress': t('certifications.tabs.inProgress'),
    planned: t('certifications.tabs.planned'),
  };

  document.querySelectorAll('[data-cert-tab]').forEach((btn) => {
    const tabKey = btn.getAttribute('data-cert-tab');
    const active = tabKey === state.certTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    if (tabKey && statusBaseLabels[tabKey] !== undefined) {
      btn.textContent = `${statusBaseLabels[tabKey]} (${statusCounts[tabKey] ?? 0})`;
    }
  });

  const statusFiltered =
    state.certTab === 'all'
      ? publishedCerts
      : publishedCerts.filter((c) => c.status === state.certTab);

  if (categoryTabsWrap) {
    clearNode(categoryTabsWrap);
    const activeCategories = (certificationsData.categories || []).filter((catId) =>
      statusFiltered.some((c) => c.category === catId)
    );

    if (state.certCategory !== 'all' && !activeCategories.includes(state.certCategory)) {
      state.certCategory = 'all';
    }

    const catTabItems = [
      { id: 'all', label: t('certifications.allCategories'), count: statusFiltered.length },
      ...activeCategories.map((catId) => ({
        id: catId,
        label: t(`certifications.categories.${catId}`) || catId,
        count: statusFiltered.filter((c) => c.category === catId).length,
      })),
    ];

    catTabItems.forEach((tab) => {
      const btn = el('button', 'filter-tab filter-tab--sm', `${tab.label} (${tab.count})`);
      btn.type = 'button';
      btn.setAttribute('data-filter-id', tab.id);
      const isActive = state.certCategory === tab.id;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
      btn.addEventListener('click', () => {
        state.certCategory = tab.id;
        renderCertificationsSection(state, t, { announce: true, focusCategoryId: tab.id });
        syncExternalLinkHints(t);
      });
      categoryTabsWrap.appendChild(btn);
    });

    if (focusCategoryId) {
      const targetBtn = Array.from(categoryTabsWrap.querySelectorAll('button[data-filter-id]')).find(
        (node) => node.getAttribute('data-filter-id') === focusCategoryId
      );
      if (targetBtn instanceof HTMLElement) targetBtn.focus();
    }
  }

  const finalList =
    state.certCategory === 'all'
      ? statusFiltered
      : statusFiltered.filter((c) => c.category === state.certCategory);

  const statusNode = document.getElementById('cert-results-status');
  if (statusNode && announce) {
    const template = finalList.length === 1 ? t('a11y.resultsCertsSingle') : t('a11y.resultsCerts');
    statusNode.textContent = String(template || '').replace('{count}', String(finalList.length));
  }

  clearNode(grid);

  if (finalList.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('p', 'empty-editorial-body', t('certifications.emptyState')));
    grid.appendChild(empty);
    return;
  }

  const certCtx = { getLang: () => state.lang, t };
  finalList.forEach((cert) => {
    grid.appendChild(createCertificateCard(cert, certCtx));
  });
}

/* ==========================================================================
   08. Professional Experience, Languages & CEFR Table
   ========================================================================== */

/**
 * @param {string} lang
 * @param {(key: string) => any} t
 */
export function renderExperienceSection(lang, t) {
  const list = document.getElementById('experience-list');
  if (list) {
    clearNode(list);
    (experienceData.positions || []).forEach((pos) => {
      const row = el('article', 'exp-row');

      const left = el('div');
      left.appendChild(el('p', 'exp-period', pickLocale(pos.period, lang)));
      left.appendChild(el('p', 'exp-location', pos.location));
      row.appendChild(left);

      const right = el('div');
      right.appendChild(el('h3', 'exp-role', pickLocale(pos.role, lang)));
      right.appendChild(el('p', 'exp-org', pos.organization));

      const bullets = pickLocale(pos.bullets, lang);
      if (Array.isArray(bullets) && bullets.length > 0) {
        const ul = el('ul', 'exp-bullets');
        bullets.forEach((b) => ul.appendChild(el('li', '', b)));
        right.appendChild(ul);
      }

      row.appendChild(right);
      list.appendChild(row);
    });
  }

  const summaryGrid = document.getElementById('languages-summary');
  if (summaryGrid) {
    clearNode(summaryGrid);
    (experienceData.languageSummary || []).forEach((item) => {
      const card = el('article', 'language-summary-card');
      const head = el('div', 'language-summary-head');
      head.appendChild(el('h4', 'language-summary-name', pickLocale(item.name, lang)));
      card.appendChild(head);

      card.appendChild(el('p', 'language-summary-level', pickLocale(item.levelLabel, lang)));

      if (item.certificateId) {
        const linkedCert = findCertificateById(item.certificateId);
        const certLink = createExternalCertificateLink(
          linkedCert,
          t('certifications.actions.viewCertificate'),
          'inline-cert-link'
        );
        if (certLink) {
          const certAction = el('div', 'language-cert-action');
          certAction.appendChild(certLink);
          card.appendChild(certAction);
        }
      }

      summaryGrid.appendChild(card);
    });
  }

  const tbody = document.getElementById('languages-tbody');
  if (tbody) {
    clearNode(tbody);
    (experienceData.languages || []).forEach((langItem) => {
      const tr = document.createElement('tr');
      const nameCell = document.createElement('td');
      const nameWrap = el('div', 'cefr-lang-cell');
      nameWrap.appendChild(el('span', '', pickLocale(langItem.name, lang)));

      if (langItem.certificateId) {
        const linkedCert = findCertificateById(langItem.certificateId);
        if (linkedCert) {
          nameWrap.appendChild(el('span', 'cefr-cert-pill', t('experience.certifiedBadge')));
          const certLink = createExternalCertificateLink(
            linkedCert,
            t('certifications.actions.viewCertificate'),
            'inline-cert-link inline-cert-link--compact'
          );
          if (certLink) {
            nameWrap.appendChild(certLink);
          }
        }
      }

      nameCell.appendChild(nameWrap);
      tr.appendChild(nameCell);
      tr.appendChild(el('td', 'mono', langItem.listening));
      tr.appendChild(el('td', 'mono', langItem.reading));
      tr.appendChild(el('td', 'mono', langItem.interaction));
      tr.appendChild(el('td', 'mono', langItem.writing));
      tbody.appendChild(tr);
    });
  }
}
