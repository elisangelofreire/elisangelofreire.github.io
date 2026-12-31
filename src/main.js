import { SITE_CONFIG, buildGitHubRepoUrl } from './config/site.config.js';
import projectsData from './data/projects.json';
import labsData from './data/labs.json';
import skillsData from './data/skills.json';
import certificationsData from './data/certifications.json';
import experienceData from './data/experience.json';
import timelineData from './data/timeline.json';
import articlesData from './data/articles.json';

import {
  clearNode,
  copyToClipboard,
  el,
  pickLocale,
  safeExternalLink,
  safeHref,
  triggerMailto,
} from './utils/safeDom.js';
import {
  canDisplayCertificateImage,
  createCertificateCard,
  createCertificateIconSvg,
  initCertificateLightbox,
  openCertificateLightbox,
} from './components/certificateGallery.js';
import {
  applyStaticTranslations,
  createTranslator,
  persistLanguagePreference,
  resolveInitialLanguage,
  syncLanguageButtons,
  updateDocumentMetadata,
} from './shared/i18n.js';
import { applyTheme as applySharedTheme, resolveInitialTheme } from './shared/theme.js';
import { createModalController } from './shared/modal.js';
import {
  bindMobileSidebar,
  closeMobileSidebar,
  initFooterYear,
  showToast,
  syncVerifiedProfileLinks,
} from './shared/shell.js';

/**
 * Curated CV document copy in English and French (strictly no phone number or date of birth).
 */
const CV_DOCUMENT_COPY = {
  en: {
    role: 'Cybersecurity Analyst in Training · Security Operations · Linux · Azure Cloud Security',
    contactLine: 'Marseille, France · elisfreire1@gmail.com · github.com/elisangelofreire · linkedin.com/in/elisângelo-freire-elisfreire1 · credly.com/users/elisangelo-afonseca-freire',
    statementHeading: 'Professional Statement & Career Objective',
    statement:
      'Career-transitioning cybersecurity professional with hands-on experience in IT support, Windows and Linux workstation maintenance, endpoint protection, malware removal, data recovery, network troubleshooting, LAN/RJ45 maintenance, and security awareness training. Former Portuguese teacher, academic coordinator, class tutor, and IT trainer with over nine years in education. Completed the Google AI Professional Certificate and Accelerate Your Job Search with AI; currently pursuing the Google Cybersecurity Professional Certificate (Assets, Threats, and Vulnerabilities). Immediate objective: Junior Cybersecurity Analyst, SOC Analyst Tier 1, IT Security Technician, or Information Security Analyst. Long-term objective: Cloud Security Engineer specializing in Microsoft Azure.',
    transferableHeading: 'Transferable Skills',
    transferableSkills: [
      'Analytical assessment of user requests, operational incidents, and recurring issues',
      'Clear written documentation, structured communication, and training delivery (9+ years in education)',
      'Calm prioritization and stress management under unpredictable situations',
      'Multidisciplinary teamwork, academic coordination, autonomy, and accountability',
      'Self-directed technical learning, persistence, and adaptability across environments',
    ],
    technicalHeading: 'Technical Skills',
    technicalSkills: [
      'Operating Systems: Ubuntu, Linux Mint, Fedora, openSUSE, Windows installation & maintenance',
      'Security & SOC Practice: System hardening, endpoint protection, malware removal, data recovery, containerized Wazuh SIEM & Linux auditd home lab',
      'Networking: Client/enterprise LAN support, connectivity troubleshooting, RJ45 cable maintenance',
      'Web, Scripting & Containers: HTML5, CSS3, JavaScript, Bash fundamentals, Docker/LXD/LXC familiarity, Git & GitHub',
      'AI & Productivity: Responsible AI workflows (Google AI Professional Certificate), LibreOffice & Microsoft Office',
    ],
    experienceHeading: 'Professional Experience',
    certificationsHeading: 'Certifications & Technical Education',
    languagesHeading: 'Languages (CEFR)',
    privacyFooter:
      'Read-only web preview (personal phone number and date of birth intentionally omitted). Request authorized access for the official English or French PDF.',
  },
  fr: {
    role: 'Analyste Cybersécurité en Formation · Opérations de sécurité · Linux · Sécurité Cloud Azure',
    contactLine: 'Marseille, France · elisfreire1@gmail.com · github.com/elisangelofreire · linkedin.com/in/elisângelo-freire-elisfreire1 · credly.com/users/elisangelo-afonseca-freire',
    statementHeading: 'Profil Professionnel & Objectif de Carrière',
    statement:
      'Professionnel en reconversion vers la cybersécurité fort d’une expérience pratique en support informatique, maintenance de postes Windows et Linux, protection des endpoints, suppression de malwares, récupération de données, dépannage réseau, maintenance LAN/RJ45 et sensibilisation à la sécurité. Ancien enseignant de portugais, coordinateur pédagogique, tuteur de classe et formateur informatique avec plus de neuf ans d’expérience. Titulaire du Google AI Professional Certificate et du cours Accelerate Your Job Search with AI ; actuellement en cours sur le Google Cybersecurity Professional Certificate (module Assets, Threats, and Vulnerabilities). Objectif immédiat : Analyste Cybersécurité Junior, Analyste SOC Niveau 1, Technicien Sécurité IT ou Analyste Sécurité de l’Information. Objectif à long terme : Ingénieur Sécurité Cloud Microsoft Azure.',
    transferableHeading: 'Compétences Transférables',
    transferableSkills: [
      'Analyse des besoins, diagnostic structuré et mise en place de plans d’action adaptés',
      'Communication claire, rédaction documentaire et animation de formations (9+ ans en éducation)',
      'Gestion du stress et priorisation sereine face aux situations imprévues',
      'Travail en équipe multidisciplinaire, coordination pédagogique, autonomie et sens des responsabilités',
      'Curiosité technique autodidacte, rigueur, persévérance et capacité d’adaptation',
    ],
    technicalHeading: 'Compétences Techniques',
    technicalSkills: [
      'Systèmes d’exploitation : Ubuntu, Linux Mint, Fedora, openSUSE, installation et maintenance Windows',
      'Sécurité & Pratique SOC : Durcissement système, protection des endpoints, suppression de malwares, récupération de données, laboratoire domestique Wazuh SIEM conteneurisé & Linux auditd',
      'Réseaux : Support LAN client/entreprise, diagnostic de connectivité, maintenance de câbles RJ45',
      'Web, Scripts & Conteneurs : HTML5, CSS3, JavaScript, bases du shell Bash, familiarité Docker/LXD/LXC, Git & GitHub',
      'IA & Bureautique : Flux IA responsables (Google AI Professional Certificate), LibreOffice & Microsoft Office',
    ],
    experienceHeading: 'Expériences Professionnelles',
    certificationsHeading: 'Certifications & Formations',
    languagesHeading: 'Langues (CECRL)',
    privacyFooter:
      'Aperçu web en lecture seule (numéro de téléphone et date de naissance volontairement omis). Demandez un accès autorisé pour recevoir le CV officiel au format PDF (FR ou EN).',
  },
};

const state = {
  lang: SITE_CONFIG.defaultLang,
  theme: 'light',
  cvLang: 'en',
  portfolioCategory: 'all',
  portfolioTech: 'all',
  portfolioType: 'all',
  portfolioStatus: 'all',
  portfolioYear: 'all',
  portfolioSort: 'featured',
  labCategory: 'all',
  certTab: 'all',
  certCategory: 'all',
  blogCategory: 'all',
  lastDraftText: '',
};

const modalController = createModalController();
const { openModal, closeModal } = modalController;

/* ==========================================================================
   Translation & Evidence Lookup Helpers
   ========================================================================== */

const t = createTranslator(() => state.lang);

function getPublishedProjects() {
  return (projectsData.projects || []).filter((item) => item.published === true);
}

function getPublishedLabs() {
  return (labsData.labs || []).filter((item) => item.published === true);
}

function getPublishedArticles() {
  return (articlesData.articles || []).filter((item) => item.published === true);
}

function getPublishedCertificates() {
  return (certificationsData.certificates || []).filter((item) => item.published === true);
}

function findCertificateById(certId) {
  if (!certId) return null;
  return (certificationsData.certificates || []).find((c) => c.id === certId) || null;
}

function getGalleryContext() {
  return {
    getLang: () => state.lang,
    t,
    resolveSkillTitle: resolveSkillName,
    getCertificates: getPublishedCertificates,
  };
}

function resolveEvidenceLabel(evidenceId) {
  const project = (projectsData.projects || []).find((p) => p.id === evidenceId);
  if (project) return pickLocale(project.displayName, state.lang);

  const lab = (labsData.labs || []).find((l) => l.id === evidenceId);
  if (lab) return `${lab.id}: ${pickLocale(lab.title, state.lang)}`;

  const cert = findCertificateById(evidenceId);
  if (cert) return pickLocale(cert.title, state.lang);

  const exp = (experienceData.positions || []).find((e) => e.id === evidenceId);
  if (exp) return `${pickLocale(exp.role, state.lang)} (${pickLocale(exp.period, state.lang)})`;

  return evidenceId;
}

function resolveSkillName(skillId) {
  for (const cat of skillsData.categories || []) {
    const match = (cat.skills || []).find((s) => s.id === skillId);
    if (match) return pickLocale(match.name, state.lang);
  }
  return skillId;
}

/* ==========================================================================
   Language & Theme State Management (Delegated to Shared Modules)
   ========================================================================== */

function applyTheme(theme, persist = false) {
  state.theme = applySharedTheme(theme, { persist, t });
}

function setLanguage(nextLang, { persist = false, updateUrl = false } = {}) {
  if (!SITE_CONFIG.supportedLangs.includes(nextLang)) return;
  state.lang = persistLanguagePreference(nextLang, { persist, updateUrl });
  state.cvLang = state.lang === 'fr' ? 'fr' : 'en';

  updateDocumentMetadata(state.lang);
  syncLanguageButtons(state.lang);
  applyStaticTranslations(t);
  applyTheme(state.theme, false);
  renderAllSections();
  if (modalController.getActiveModalId() === 'cv-modal') {
    renderCvModalContent();
  }
}

/* ==========================================================================
   01. Home Section (Focus Card, Dynamic Verified Stats, Featured Repos)
   ========================================================================== */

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

function renderHomeSection() {
  // Three-paragraph concise introduction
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

  // Reorganized Current Focus Card (3 semantic groups + discreet Learning Journey link)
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

        const heading = el('h4', 'focus-group-heading', group.heading);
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

  // Verified dynamic statistics:
  // - Zero-value metrics are automatically hidden.
  // - Unverified repos are NEVER counted as completed projects.
  // - Completed cybersecurity projects, completed labs, and published articles
  //   automatically take priority over baseline indicators once > 0 (max 4 displayed).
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

  // Featured Projects preview
  const featuredGrid = document.getElementById('featured-projects-grid');
  if (featuredGrid) {
    clearNode(featuredGrid);
    const featured = getPublishedProjects()
      .filter((p) => p.featured === true)
      .slice(0, 3);

    featured.forEach((project) => {
      featuredGrid.appendChild(createProjectCard(project));
    });
  }
}

/* ==========================================================================
   02. About Section
   ========================================================================== */

function renderAboutSection() {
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

function renderSkillsSection() {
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
      head.appendChild(el('span', 'skill-entry-name', pickLocale(skill.name, state.lang)));
      head.appendChild(el('span', 'skill-level-tag', t(`skills.levels.${skill.level}`) || skill.level));
      entry.appendChild(head);

      entry.appendChild(el('p', 'skill-entry-detail', pickLocale(skill.detail, state.lang)));

      if (Array.isArray(skill.evidence) && skill.evidence.length > 0) {
        const labels = skill.evidence.map((id) => resolveEvidenceLabel(id)).join(' · ');
        entry.appendChild(el('p', 'skill-evidence', `${evidencePrefix} ${labels}`));
      }

      if (skill.certificateId) {
        const linkedCert = findCertificateById(skill.certificateId);
        if (linkedCert && canDisplayCertificateImage(linkedCert)) {
          const certRow = el('div', 'skill-cert-action');
          certRow.appendChild(createCertificateIconSvg('inline-cert-svg'));
          const viewBtn = el('button', 'inline-cert-btn', t('skills.viewCertificate'));
          viewBtn.type = 'button';
          viewBtn.addEventListener('click', () => openCertificateLightbox(linkedCert.id, viewBtn));
          certRow.appendChild(viewBtn);
          entry.appendChild(certRow);
        }
      }

      card.appendChild(entry);
    });

    grid.appendChild(card);
  });
}

/* ==========================================================================
   04. Technical Portfolio (Category Tabs, Filters, Sorting, Case Studies, Roadmap)
   ========================================================================== */

function getStatusBadgeClass(status) {
  switch (status) {
    case 'completed':
      return 'status-badge status-badge--completed';
    case 'in-progress':
      return 'status-badge status-badge--in-progress';
    case 'unverified':
      return 'status-badge status-badge--unverified';
    default:
      return 'status-badge status-badge--planned';
  }
}

function createProjectCard(project) {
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

  body.appendChild(el('h3', 'project-title', pickLocale(project.displayName, state.lang)));
  body.appendChild(el('p', 'project-desc', pickLocale(project.shortDescription, state.lang)));

  const attribution = pickLocale(project.attribution, state.lang);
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

  const repoUrl = buildGitHubRepoUrl(project.repository);
  const repoLink = safeExternalLink(repoUrl, t('portfolio.card.github'), 'project-action-link');
  if (repoLink) linksRow.appendChild(repoLink);

  if (project.liveDemoUrl) {
    const demoLink = safeExternalLink(project.liveDemoUrl, t('portfolio.card.liveDemo'), 'project-action-link');
    if (demoLink) linksRow.appendChild(demoLink);
  }

  const caseBtn = el('button', 'project-action-link', t('portfolio.card.caseStudy'));
  caseBtn.type = 'button';
  caseBtn.addEventListener('click', () => openProjectCaseStudy(project));
  linksRow.appendChild(caseBtn);

  body.appendChild(linksRow);
  card.appendChild(body);
  return card;
}

function populateSelectOptions(selectId, defaultLabel, values, currentValue, labelFormatter = (v) => v) {
  const select = document.getElementById(selectId);
  if (!select) return;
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

function renderPortfolioControls() {
  const published = getPublishedProjects();

  // Category tabs: automatically hide categories with zero published projects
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
      btn.setAttribute('role', 'tab');
      const isActive = state.portfolioCategory === tab.id;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
      btn.addEventListener('click', () => {
        state.portfolioCategory = tab.id;
        renderPortfolioControls();
        renderPortfolioGrid();
      });
      tabsWrap.appendChild(btn);
    });
  }

  // Dynamic facet options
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
  if (sortSelect) {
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

function renderPortfolioGrid() {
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
    return pickLocale(a.displayName, state.lang).localeCompare(pickLocale(b.displayName, state.lang));
  });

  if (list.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('p', 'empty-editorial-body', t('portfolio.emptyState')));
    const resetBtn = el('button', 'btn btn-secondary btn-xs', t('portfolio.controls.reset'));
    resetBtn.type = 'button';
    resetBtn.style.marginTop = '0.75rem';
    resetBtn.addEventListener('click', () => {
      state.portfolioCategory = 'all';
      state.portfolioTech = 'all';
      state.portfolioType = 'all';
      state.portfolioStatus = 'all';
      state.portfolioYear = 'all';
      renderPortfolioControls();
      renderPortfolioGrid();
    });
    empty.appendChild(resetBtn);
    grid.appendChild(empty);
    return;
  }

  list.forEach((project) => {
    grid.appendChild(createProjectCard(project));
  });
}

function renderPlannedRoadmap() {
  const grid = document.getElementById('planned-roadmap-grid');
  if (!grid) return;
  clearNode(grid);

  (projectsData.plannedRoadmap || []).forEach((item) => {
    const card = el('article', 'planned-item');
    const top = el('div', 'planned-item-top');
    top.appendChild(el('h4', 'planned-item-title', pickLocale(item.displayName, state.lang)));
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

function openProjectCaseStudy(project) {
  const metaNode = document.getElementById('project-modal-meta');
  const titleNode = document.getElementById('project-modal-title');
  const bodyNode = document.getElementById('project-modal-body');
  const linksNode = document.getElementById('project-modal-links');
  if (!metaNode || !titleNode || !bodyNode || !linksNode) return;

  metaNode.textContent = `${project.repository} · ${t(`portfolio.types.${project.type}`) || project.type} · ${t('portfolio.card.updated')}: ${project.updatedAt}`;
  titleNode.textContent = pickLocale(project.displayName, state.lang);

  clearNode(bodyNode);
  clearNode(linksNode);

  const cs = project.caseStudy || {};

  const appendTextSection = (headingKey, value) => {
    const resolved = pickLocale(value, state.lang);
    if (!resolved) return;
    const sec = el('div', 'case-section');
    sec.appendChild(el('h4', '', t(`portfolio.caseStudy.${headingKey}`)));
    sec.appendChild(el('p', '', resolved));
    bodyNode.appendChild(sec);
  };

  const appendListSection = (headingKey, listObj) => {
    const items = pickLocale(listObj, state.lang);
    if (!Array.isArray(items) || items.length === 0) return;
    const sec = el('div', 'case-section');
    sec.appendChild(el('h4', '', t(`portfolio.caseStudy.${headingKey}`)));
    const ul = el('ul');
    items.forEach((entry) => ul.appendChild(el('li', '', entry)));
    sec.appendChild(ul);
    bodyNode.appendChild(sec);
  };

  // 13-section structured case study (displaying only verified populated sections)
  appendTextSection('overview', cs.overview || project.shortDescription);
  appendTextSection('problemStatement', cs.problemStatement);
  appendListSection('learningObjectives', cs.learningObjectives);

  if (Array.isArray(project.technologies) && project.technologies.length > 0) {
    const techSec = el('div', 'case-section');
    techSec.appendChild(el('h4', '', t('portfolio.caseStudy.technologies')));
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

  const repoUrl = buildGitHubRepoUrl(project.repository);
  if (repoUrl) {
    const repoSec = el('div', 'case-section');
    repoSec.appendChild(el('h4', '', t('portfolio.caseStudy.repository')));
    const link = safeExternalLink(repoUrl, repoUrl, 'contact-link mono');
    if (link) repoSec.appendChild(link);
    bodyNode.appendChild(repoSec);

    const footerRepoBtn = safeExternalLink(repoUrl, t('portfolio.card.github'), 'btn btn-primary btn-sm');
    if (footerRepoBtn) linksNode.appendChild(footerRepoBtn);
  }

  if (project.liveDemoUrl) {
    const footerDemoBtn = safeExternalLink(project.liveDemoUrl, t('portfolio.card.liveDemo'), 'btn btn-secondary btn-sm');
    if (footerDemoBtn) linksNode.appendChild(footerDemoBtn);
  }

  const verificationNote = pickLocale(cs.verificationNote, state.lang);
  if (verificationNote) {
    const verifyBox = el('div', 'case-verify-box');
    verifyBox.appendChild(el('strong', '', `${t('portfolio.caseStudy.verificationNote')}: `));
    verifyBox.appendChild(document.createTextNode(verificationNote));
    bodyNode.appendChild(verifyBox);
  }

  openModal('project-modal');
}

/* ==========================================================================
   05. Cybersecurity Labs
   ========================================================================== */

function labMatchesCategory(lab, catId) {
  if (catId === 'all') return true;
  if (lab.category === catId) return true;
  return Array.isArray(lab.additionalCategories) && lab.additionalCategories.includes(catId);
}

function renderLabsSection() {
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
    btn.setAttribute('role', 'tab');
    const isActive = state.labCategory === tab.id;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.addEventListener('click', () => {
      state.labCategory = tab.id;
      renderLabsSection();
    });
    tabsWrap.appendChild(btn);
  });

  const filtered = publishedLabs.filter((lab) => labMatchesCategory(lab, state.labCategory));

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
    titleWrap.appendChild(el('h3', 'lab-title', pickLocale(lab.title, state.lang)));
    head.appendChild(titleWrap);
    head.appendChild(el('span', getStatusBadgeClass(lab.status), t(`portfolio.statuses.${lab.status}`) || lab.status));
    card.appendChild(head);

    // Key metadata row
    const metaGrid = el('dl', 'lab-meta-grid');
    const metaEntries = [
      { dt: t('labs.fields.date'), dd: lab.date },
      { dt: t('labs.fields.difficulty'), dd: pickLocale(lab.difficulty, state.lang) },
      { dt: t('labs.fields.duration'), dd: pickLocale(lab.estimatedDuration, state.lang) },
      { dt: t('labs.fields.environment'), dd: lab.environment },
    ];
    metaEntries.forEach((entry) => {
      const cell = el('div', 'lab-meta-cell');
      cell.appendChild(el('dt', '', entry.dt));
      cell.appendChild(el('dd', '', entry.dd));
      metaGrid.appendChild(cell);
    });
    card.appendChild(metaGrid);

    // Structured details grid
    const detailsGrid = el('div', 'lab-details-grid');

    const objectives = pickLocale(lab.learningObjectives, state.lang);
    if (Array.isArray(objectives) && objectives.length > 0) {
      const block = el('div', 'lab-detail-block');
      block.appendChild(el('h4', '', t('labs.fields.objectives')));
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
      const text = pickLocale(val, state.lang);
      if (!text) return;
      const block = el('div', 'lab-detail-block');
      block.appendChild(el('h4', '', t(`labs.fields.${key}`)));
      block.appendChild(el('p', '', text));
      detailsGrid.appendChild(block);
    });

    if (Array.isArray(lab.tools) && lab.tools.length > 0) {
      const toolsBlock = el('div', 'lab-detail-block');
      toolsBlock.appendChild(el('h4', '', t('labs.fields.tools')));
      const badges = el('div', 'tech-badges');
      lab.tools.forEach((tool) => badges.appendChild(el('span', 'tech-badge', tool)));
      toolsBlock.appendChild(badges);
      detailsGrid.appendChild(toolsBlock);
    }

    if (Array.isArray(lab.relatedSkills) && lab.relatedSkills.length > 0) {
      const skillsBlock = el('div', 'lab-detail-block');
      skillsBlock.appendChild(el('h4', '', t('labs.fields.relatedSkills')));
      const skillNames = lab.relatedSkills.map((id) => resolveSkillName(id)).join(' · ');
      skillsBlock.appendChild(el('p', '', skillNames));
      detailsGrid.appendChild(skillsBlock);
    }

    card.appendChild(detailsGrid);

    if (lab.githubUrl) {
      const repoLink = safeExternalLink(lab.githubUrl, t('labs.fields.github'), 'inline-link');
      if (repoLink) {
        repoLink.style.display = 'inline-block';
        repoLink.style.marginTop = '1rem';
        card.appendChild(repoLink);
      }
    }

    listWrap.appendChild(card);
  });
}

/* ==========================================================================
   06. Learning Journey Timeline (7 Stages)
   ========================================================================== */

function renderJourneySection() {
  const list = document.getElementById('journey-timeline');
  if (!list) return;
  clearNode(list);

  (timelineData.milestones || []).forEach((milestone) => {
    const li = el('li', 'journey-item');
    const head = el('div', 'journey-item-head');
    head.appendChild(el('span', 'journey-period', pickLocale(milestone.period, state.lang)));
    head.appendChild(
      el('span', getStatusBadgeClass(milestone.status), t(`portfolio.statuses.${milestone.status}`) || milestone.status)
    );
    li.appendChild(head);
    li.appendChild(el('h3', 'journey-title', pickLocale(milestone.title, state.lang)));
    li.appendChild(el('p', 'journey-detail', pickLocale(milestone.detail, state.lang)));
    list.appendChild(li);
  });
}

/* ==========================================================================
   07. Certifications & Education (Status + Category Filters + Gallery)
   ========================================================================== */

function renderCertificationsSection() {
  const grid = document.getElementById('certifications-grid');
  const categoryTabsWrap = document.getElementById('cert-category-tabs');
  if (!grid) return;

  const publishedCerts = getPublishedCertificates();

  // Status filter tabs
  const statusCounts = {
    all: publishedCerts.length,
    completed: publishedCerts.filter((c) => c.status === 'completed').length,
    'in-progress': publishedCerts.filter((c) => c.status === 'in-progress').length,
    planned: publishedCerts.filter((c) => c.status === 'planned').length,
  };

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
    btn.setAttribute('aria-selected', String(active));
    if (tabKey && statusBaseLabels[tabKey] !== undefined) {
      btn.textContent = `${statusBaseLabels[tabKey]} (${statusCounts[tabKey] ?? 0})`;
    }
  });

  const statusFiltered =
    state.certTab === 'all'
      ? publishedCerts
      : publishedCerts.filter((c) => c.status === state.certTab);

  // Category filter tabs (auto-hide empty categories)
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
      btn.setAttribute('role', 'tab');
      const isActive = state.certCategory === tab.id;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
      btn.addEventListener('click', () => {
        state.certCategory = tab.id;
        renderCertificationsSection();
      });
      categoryTabsWrap.appendChild(btn);
    });
  }

  const finalList =
    state.certCategory === 'all'
      ? statusFiltered
      : statusFiltered.filter((c) => c.category === state.certCategory);

  clearNode(grid);

  if (finalList.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('p', 'empty-editorial-body', t('certifications.emptyState')));
    grid.appendChild(empty);
    return;
  }

  const galleryCtx = getGalleryContext();
  finalList.forEach((cert) => {
    grid.appendChild(createCertificateCard(cert, galleryCtx));
  });
}

/* ==========================================================================
   08. Professional Experience, Languages & Communication, CEFR Table
   ========================================================================== */

function renderExperienceSection() {
  const list = document.getElementById('experience-list');
  if (list) {
    clearNode(list);
    (experienceData.positions || []).forEach((pos) => {
      const row = el('article', 'exp-row');

      const left = el('div');
      left.appendChild(el('p', 'exp-period', pickLocale(pos.period, state.lang)));
      left.appendChild(el('p', 'exp-location', pos.location));
      row.appendChild(left);

      const right = el('div');
      right.appendChild(el('h3', 'exp-role', pickLocale(pos.role, state.lang)));
      right.appendChild(el('p', 'exp-org', pos.organization));

      const bullets = pickLocale(pos.bullets, state.lang);
      if (Array.isArray(bullets) && bullets.length > 0) {
        const ul = el('ul', 'exp-bullets');
        bullets.forEach((b) => ul.appendChild(el('li', '', b)));
        right.appendChild(ul);
      }

      row.appendChild(right);
      list.appendChild(row);
    });
  }

  // Languages & Communication Summary Cards (Portuguese, French CLOE B1, English)
  const summaryGrid = document.getElementById('languages-summary');
  if (summaryGrid) {
    clearNode(summaryGrid);
    (experienceData.languageSummary || []).forEach((item) => {
      const card = el('article', 'language-summary-card');
      const head = el('div', 'language-summary-head');
      head.appendChild(el('h4', 'language-summary-name', pickLocale(item.name, state.lang)));
      card.appendChild(head);

      card.appendChild(el('p', 'language-summary-level', pickLocale(item.levelLabel, state.lang)));

      if (item.certificateId) {
        const linkedCert = findCertificateById(item.certificateId);
        if (linkedCert && canDisplayCertificateImage(linkedCert)) {
          const certAction = el('div', 'language-cert-action');
          certAction.appendChild(createCertificateIconSvg('inline-cert-svg'));
          const viewBtn = el('button', 'inline-cert-btn', t('experience.viewCertificate'));
          viewBtn.type = 'button';
          viewBtn.addEventListener('click', () => openCertificateLightbox(linkedCert.id, viewBtn));
          certAction.appendChild(viewBtn);
          card.appendChild(certAction);
        }
      }

      summaryGrid.appendChild(card);
    });
  }

  // CEFR Proficiency Breakdown Table
  const tbody = document.getElementById('languages-tbody');
  if (tbody) {
    clearNode(tbody);
    (experienceData.languages || []).forEach((langItem) => {
      const tr = document.createElement('tr');
      const nameCell = document.createElement('td');
      const nameWrap = el('div', 'cefr-lang-cell');
      nameWrap.appendChild(el('span', '', pickLocale(langItem.name, state.lang)));

      if (langItem.certificateId) {
        const linkedCert = findCertificateById(langItem.certificateId);
        if (linkedCert) {
          nameWrap.appendChild(el('span', 'cefr-cert-pill', t('experience.certifiedBadge')));
          if (canDisplayCertificateImage(linkedCert)) {
            const viewBtn = el('button', 'inline-cert-btn inline-cert-btn--compact');
            viewBtn.type = 'button';
            viewBtn.appendChild(createCertificateIconSvg('inline-cert-svg'));
            viewBtn.appendChild(el('span', '', t('experience.viewCertificate')));
            viewBtn.addEventListener('click', () => openCertificateLightbox(linkedCert.id, viewBtn));
            nameWrap.appendChild(viewBtn);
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

/* ==========================================================================
   09. Technical Blog (Honest Empty State + Structured Article Reader)
   ========================================================================== */

function renderBlogSection() {
  const tabsWrap = document.getElementById('blog-category-tabs');
  const contentWrap = document.getElementById('blog-content');
  if (!tabsWrap || !contentWrap) return;

  clearNode(tabsWrap);
  clearNode(contentWrap);

  const published = getPublishedArticles();

  if (published.length === 0) {
    const empty = el('div', 'empty-editorial-card');
    empty.appendChild(el('h3', 'empty-editorial-title', t('blog.emptyTitle')));
    empty.appendChild(el('p', 'empty-editorial-body', t('blog.emptyBody')));
    contentWrap.appendChild(empty);

    const plannedTopics = articlesData.plannedTopics || [];
    if (plannedTopics.length > 0) {
      const plannedHeading = el('h3', 'subsection-title', t('blog.plannedHeading'));
      plannedHeading.style.marginTop = '1.75rem';
      contentWrap.appendChild(plannedHeading);

      const grid = el('div', 'articles-grid');
      plannedTopics.forEach((topic) => {
        const card = el('article', 'article-card article-card--planned');
        const metaRow = el('div', 'project-meta-row');
        metaRow.appendChild(el('span', 'article-meta', t(`blog.categories.${topic.category}`) || topic.category));
        metaRow.appendChild(el('span', 'status-badge status-badge--planned', t('portfolio.statuses.planned')));
        card.appendChild(metaRow);

        card.appendChild(el('h4', 'article-title', pickLocale(topic.title, state.lang)));
        card.appendChild(el('p', 'article-desc', pickLocale(topic.description, state.lang)));

        if (Array.isArray(topic.tags) && topic.tags.length > 0) {
          const tags = el('div', 'tech-badges');
          topic.tags.forEach((tag) => tags.appendChild(el('span', 'tech-badge', tag)));
          card.appendChild(tags);
        }

        grid.appendChild(card);
      });
      contentWrap.appendChild(grid);
    }
    return;
  }

  // Active categories only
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
    btn.setAttribute('role', 'tab');
    const isActive = state.blogCategory === tab.id;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.addEventListener('click', () => {
      state.blogCategory = tab.id;
      renderBlogSection();
    });
    tabsWrap.appendChild(btn);
  });

  const filtered = published.filter((article) => state.blogCategory === 'all' || article.category === state.blogCategory);
  const grid = el('div', 'articles-grid');

  filtered.forEach((article) => {
    const card = el('article', 'article-card');
    const meta = `${t(`blog.categories.${article.category}`) || article.category} · ${article.date || ''} · ${article.readingTime || 5} ${t('blog.readingTime')}`;
    card.appendChild(el('p', 'article-meta', meta));
    card.appendChild(el('h3', 'article-title', pickLocale(article.title, state.lang)));
    card.appendChild(el('p', 'article-desc', pickLocale(article.summary, state.lang)));

    if (Array.isArray(article.tags) && article.tags.length > 0) {
      const tags = el('div', 'tech-badges');
      article.tags.forEach((tag) => tags.appendChild(el('span', 'tech-badge', tag)));
      card.appendChild(tags);
    }

    const readBtn = el('button', 'project-action-link', t('blog.readArticle'));
    readBtn.type = 'button';
    readBtn.style.alignSelf = 'flex-start';
    readBtn.addEventListener('click', () => openArticleReader(article));
    card.appendChild(readBtn);

    grid.appendChild(card);
  });

  contentWrap.appendChild(grid);
}

function openArticleReader(article) {
  const metaNode = document.getElementById('article-modal-meta');
  const titleNode = document.getElementById('article-modal-title');
  const bodyNode = document.getElementById('article-modal-body');
  if (!metaNode || !titleNode || !bodyNode) return;

  metaNode.textContent = `${t(`blog.categories.${article.category}`) || article.category} · ${article.date || ''} · ${article.readingTime || 5} ${t('blog.readingTime')}`;
  titleNode.textContent = pickLocale(article.title, state.lang);
  clearNode(bodyNode);

  const sections = pickLocale(article.sections, state.lang);
  if (Array.isArray(sections) && sections.length > 1) {
    const toc = el('div', 'case-section');
    toc.appendChild(el('h4', '', t('blog.tocHeading')));
    const ul = el('ul');
    sections.forEach((sec, idx) => {
      if (sec.heading) {
        const li = el('li');
        const link = el('a', 'contact-link', sec.heading);
        link.href = `#article-sec-${idx}`;
        li.appendChild(link);
        ul.appendChild(li);
      }
    });
    toc.appendChild(ul);
    bodyNode.appendChild(toc);
  }

  if (Array.isArray(sections)) {
    sections.forEach((sec, idx) => {
      const secEl = el('div', 'case-section');
      secEl.id = `article-sec-${idx}`;
      if (sec.heading) secEl.appendChild(el('h4', '', sec.heading));
      if (Array.isArray(sec.paragraphs)) {
        sec.paragraphs.forEach((p) => secEl.appendChild(el('p', '', p)));
      }
      if (sec.code) {
        const pre = document.createElement('pre');
        pre.style.overflowX = 'auto';
        pre.style.padding = '0.85rem';
        pre.style.borderRadius = '6px';
        pre.style.background = 'var(--bg-alt)';
        pre.style.border = '1px solid var(--border-subtle)';
        const code = document.createElement('code');
        code.textContent = sec.code;
        pre.appendChild(code);
        secEl.appendChild(pre);
      }
      bodyNode.appendChild(secEl);
    });
  }

  if (Array.isArray(article.relatedProjects) && article.relatedProjects.length > 0) {
    const rel = el('div', 'case-section');
    rel.appendChild(el('h4', '', t('blog.relatedProjectsHeading')));
    const ul = el('ul');
    article.relatedProjects.forEach((pid) => ul.appendChild(el('li', '', resolveEvidenceLabel(pid))));
    rel.appendChild(ul);
    bodyNode.appendChild(rel);
  }

  if (Array.isArray(article.references) && article.references.length > 0) {
    const refs = el('div', 'case-section');
    refs.appendChild(el('h4', '', t('blog.referencesHeading')));
    const ul = el('ul');
    article.references.forEach((ref) => {
      const li = el('li');
      const link = safeExternalLink(ref.url, ref.label || ref.url, 'contact-link');
      if (link) {
        li.appendChild(link);
      } else {
        li.textContent = ref.label || '';
      }
      ul.appendChild(li);
    });
    refs.appendChild(ul);
    bodyNode.appendChild(refs);
  }

  openModal('article-modal');
}

/* ==========================================================================
   CV Modal (English & French Versions + Protected PDF Workflow)
   ========================================================================== */

function renderCvModalContent() {
  const cvLang = state.cvLang === 'fr' ? 'fr' : 'en';
  const copy = CV_DOCUMENT_COPY[cvLang];
  const fileCfg = SITE_CONFIG.cvFiles[cvLang] || { directUrl: '', cloudRequestUrl: '' };

  document.querySelectorAll('[data-cv-lang]').forEach((btn) => {
    const active = btn.getAttribute('data-cv-lang') === cvLang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Toggle Direct Download vs Authorized Request button based on site.config.js
  const directLink = document.getElementById('cv-direct-download-link');
  const requestBtn = document.getElementById('cv-request-toggle-btn');
  const requestPanel = document.getElementById('cv-request-panel');
  const cloudLink = document.getElementById('cv-cloud-link');

  const safeDirect = safeHref(fileCfg.directUrl);
  if (directLink && requestBtn) {
    if (safeDirect) {
      directLink.href = safeDirect;
      directLink.hidden = false;
      requestBtn.hidden = true;
      if (requestPanel) requestPanel.hidden = true;
    } else {
      directLink.hidden = true;
      requestBtn.hidden = false;
    }
  }

  if (cloudLink) {
    const safeCloud = safeHref(fileCfg.cloudRequestUrl);
    if (safeCloud) {
      cloudLink.href = safeCloud;
      cloudLink.hidden = false;
    } else {
      cloudLink.hidden = true;
    }
  }

  const sheet = document.getElementById('cv-preview-sheet');
  if (!sheet) return;
  clearNode(sheet);

  // Header
  const header = el('div', 'cv-doc-header');
  header.appendChild(el('h4', 'cv-doc-name', SITE_CONFIG.fullName));
  header.appendChild(el('p', 'cv-doc-role', copy.role));
  header.appendChild(el('p', 'cv-doc-contact', copy.contactLine));
  sheet.appendChild(header);

  // Professional Statement
  const stmtSec = el('section', 'cv-doc-section');
  stmtSec.appendChild(el('h5', 'cv-doc-heading', copy.statementHeading));
  stmtSec.appendChild(el('p', 'cv-doc-text', copy.statement));
  sheet.appendChild(stmtSec);

  // Transferable Skills & Technical Skills immediately after Professional Statement
  const skillsSec = el('section', 'cv-doc-section');
  const skillsGrid = el('div', 'cv-doc-skills-grid');

  const colLeft = el('div');
  colLeft.appendChild(el('h5', 'cv-doc-heading', copy.transferableHeading));
  const ulTrans = el('ul', 'cv-doc-bullets');
  copy.transferableSkills.forEach((item) => ulTrans.appendChild(el('li', '', item)));
  colLeft.appendChild(ulTrans);

  const colRight = el('div');
  colRight.appendChild(el('h5', 'cv-doc-heading', copy.technicalHeading));
  const ulTech = el('ul', 'cv-doc-bullets');
  copy.technicalSkills.forEach((item) => ulTech.appendChild(el('li', '', item)));
  colRight.appendChild(ulTech);

  skillsGrid.appendChild(colLeft);
  skillsGrid.appendChild(colRight);
  skillsSec.appendChild(skillsGrid);
  sheet.appendChild(skillsSec);

  // Professional Experience
  const expSec = el('section', 'cv-doc-section');
  expSec.appendChild(el('h5', 'cv-doc-heading', copy.experienceHeading));
  (experienceData.positions || []).forEach((pos) => {
    const entry = el('div', 'cv-doc-entry');
    const top = el('div', 'cv-doc-entry-top');
    top.appendChild(el('span', 'cv-doc-entry-title', pickLocale(pos.role, cvLang)));
    top.appendChild(el('span', 'cv-doc-entry-date', `${pickLocale(pos.period, cvLang)} · ${pos.location}`));
    entry.appendChild(top);
    entry.appendChild(el('p', 'cv-doc-entry-org', pos.organization));

    const bullets = pickLocale(pos.bullets, cvLang);
    if (Array.isArray(bullets)) {
      const ul = el('ul', 'cv-doc-bullets');
      bullets.forEach((b) => ul.appendChild(el('li', '', b)));
      entry.appendChild(ul);
    }
    expSec.appendChild(entry);
  });
  sheet.appendChild(expSec);

  // Certifications & Education (In Progress + Completed)
  const certSec = el('section', 'cv-doc-section');
  certSec.appendChild(el('h5', 'cv-doc-heading', copy.certificationsHeading));
  const publishedCerts = getPublishedCertificates();
  const certItems = [
    ...publishedCerts.filter((c) => c.status === 'in-progress'),
    ...publishedCerts.filter((c) => c.status === 'completed'),
  ];
  certItems.forEach((cert) => {
    const entry = el('div', 'cv-doc-entry');
    const top = el('div', 'cv-doc-entry-top');
    top.appendChild(el('span', 'cv-doc-entry-title', pickLocale(cert.title, cvLang)));
    const statusText =
      cert.status === 'in-progress'
        ? cvLang === 'fr'
          ? 'En cours'
          : 'In progress'
        : cert.issueDate || '';
    if (statusText) {
      top.appendChild(el('span', 'cv-doc-entry-date', String(statusText)));
    }
    entry.appendChild(top);
    const orgLine = [cert.issuer, cert.platform].filter(Boolean).join(' · ');
    if (orgLine) {
      entry.appendChild(el('p', 'cv-doc-entry-org', orgLine));
    }
    if (cert.currentCourse) {
      entry.appendChild(el('p', 'cv-doc-text', pickLocale(cert.currentCourse, cvLang)));
    }
    certSec.appendChild(entry);
  });
  sheet.appendChild(certSec);

  // Languages
  const langSec = el('section', 'cv-doc-section');
  langSec.appendChild(el('h5', 'cv-doc-heading', copy.languagesHeading));
  const langSummary = (experienceData.languageSummary || [])
    .map((l) => `${pickLocale(l.name, cvLang)} — ${pickLocale(l.levelLabel, cvLang)}`)
    .join(' · ');
  langSec.appendChild(el('p', 'cv-doc-text', langSummary));
  sheet.appendChild(langSec);

  // Privacy footnote
  const foot = el('p', 'section-footnote', copy.privacyFooter);
  sheet.appendChild(foot);
}

/* Modal and mobile drawer controls are provided by src/shared/modal.js and src/shared/shell.js */

/* ==========================================================================
   Share Modal
   ========================================================================== */

function getShareableUrl() {
  try {
    const url = new URL(window.location.href);
    url.hash = '';
    if (state.lang === SITE_CONFIG.defaultLang) {
      url.searchParams.delete('lang');
    } else {
      url.searchParams.set('lang', state.lang);
    }
    return url.toString();
  } catch {
    return SITE_CONFIG.publicSiteUrl;
  }
}

function openShareModal() {
  const shareUrl = getShareableUrl();
  const shareText = t('shareModal.shareText');

  const urlInput = document.getElementById('share-url-input');
  if (urlInput) urlInput.value = shareUrl;

  const linkedinLink = document.getElementById('share-linkedin-link');
  if (linkedinLink) {
    linkedinLink.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  }

  const emailLink = document.getElementById('share-email-link');
  if (emailLink) {
    const body = `${shareText}\n\n${shareUrl}`;
    emailLink.href = `mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(body)}`;
  }

  openModal('share-modal');
}

/* ==========================================================================
   Contact Form & CV Request Form Handlers
   ========================================================================== */

function bindContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const copyEmailBtn = document.getElementById('copy-email-btn');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', async () => {
      const ok = await copyToClipboard(SITE_CONFIG.email);
      if (ok) showToast(t('contact.copiedEmail'));
    });
  }

  const copyDraftBtn = document.getElementById('copy-draft-btn');
  if (copyDraftBtn) {
    copyDraftBtn.addEventListener('click', async () => {
      if (!state.lastDraftText) return;
      const ok = await copyToClipboard(state.lastDraftText);
      if (ok) showToast(t('contact.copiedDraft'));
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const name = (document.getElementById('contact-name')?.value || '').trim();
    const email = (document.getElementById('contact-email')?.value || '').trim();
    const topicSelect = document.getElementById('contact-topic');
    const topicLabel = topicSelect && topicSelect.selectedOptions[0] ? topicSelect.selectedOptions[0].textContent : '';
    const subject = (document.getElementById('contact-subject')?.value || '').trim();
    const message = (document.getElementById('contact-message')?.value || '').trim();

    const setErr = (id, msg) => {
      const node = document.getElementById(id);
      if (node) node.textContent = msg;
    };

    let valid = true;
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!name) {
      setErr('error-name', t('contact.form.errors.name'));
      valid = false;
    } else {
      setErr('error-name', '');
    }

    if (!emailPattern.test(email)) {
      setErr('error-email', t('contact.form.errors.email'));
      valid = false;
    } else {
      setErr('error-email', '');
    }

    if (!subject) {
      setErr('error-subject', t('contact.form.errors.subject'));
      valid = false;
    } else {
      setErr('error-subject', '');
    }

    if (message.length < 10) {
      setErr('error-message', t('contact.form.errors.message'));
      valid = false;
    } else {
      setErr('error-message', '');
    }

    if (!valid) return;

    const fullSubject = `[Portfolio] ${subject}`;
    const bodyText = `From: ${name} (${email})\nTopic: ${topicLabel}\n\n${message}`;
    const mailtoHref = `mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(fullSubject)}&body=${encodeURIComponent(bodyText)}`;

    state.lastDraftText = `To: ${SITE_CONFIG.email}\nSubject: ${fullSubject}\n\n${bodyText}`;

    const statusBox = document.getElementById('form-status');
    const statusText = document.getElementById('form-status-text');
    const fallbackLink = document.getElementById('mailto-fallback-link');
    if (statusText) statusText.textContent = t('contact.form.readyMessage');
    if (fallbackLink) fallbackLink.href = mailtoHref;
    if (statusBox) statusBox.hidden = false;

    triggerMailto(mailtoHref);
  });
}

function bindCvRequestWorkflow() {
  const toggleBtn = document.getElementById('cv-request-toggle-btn');
  const panel = document.getElementById('cv-request-panel');
  const form = document.getElementById('cv-request-form');
  const copyBtn = document.getElementById('cv-req-copy-btn');
  const feedback = document.getElementById('cv-request-feedback');

  if (toggleBtn && panel) {
    toggleBtn.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        const nameInput = document.getElementById('cv-req-name');
        if (nameInput) nameInput.focus();
      }
    });
  }

  const buildRequestPayload = () => {
    const name = (document.getElementById('cv-req-name')?.value || '').trim();
    const org = (document.getElementById('cv-req-org')?.value || '').trim();
    const langLabel = state.cvLang === 'fr' ? 'French (FR)' : 'English (EN)';
    const subject = `CV PDF Access Request (${langLabel}) — ${name || 'Recruiter'}`;
    const body = `Hello Elisângelo,\n\nI would like to request authorized access to your official ${langLabel} CV (PDF).\n\nName: ${name}\nOrganization / Role: ${org}\n\nThank you.`;
    return { name, org, subject, body };
  };

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const { name, org, subject, body } = buildRequestPayload();
      if (!name || !org) {
        if (feedback) {
          feedback.textContent = t('cvModal.requestPanel.validationError');
          feedback.hidden = false;
        }
        return;
      }

      const mailtoHref = `mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (feedback) {
        feedback.textContent = t('cvModal.requestPanel.readyFeedback');
        feedback.hidden = false;
      }
      triggerMailto(mailtoHref);
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const { subject, body } = buildRequestPayload();
      const ok = await copyToClipboard(`To: ${SITE_CONFIG.email}\nSubject: ${subject}\n\n${body}`);
      if (ok) showToast(t('cvModal.requestPanel.copiedToast'));
    });
  }

  // Prevent copying from protected CV preview sheet
  const cvSheet = document.getElementById('cv-preview-sheet');
  if (cvSheet) {
    cvSheet.addEventListener('copy', (event) => {
      event.preventDefault();
      showToast(t('cvModal.printBlockedToast'));
    });
  }

  // Intercept Ctrl/Cmd + P when CV modal is open
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
      if (modalController.getActiveModalId() === 'cv-modal') {
        event.preventDefault();
        showToast(t('cvModal.printBlockedToast'));
      }
    }
  });
}

/* ==========================================================================
   Synchronized Hash Navigation, Browser History & Scroll Spy (10 Sections)
   ========================================================================== */

const SECTION_HASH_ALIASES = {
  journey: 'learning-journey',
};

function setupScrollSpy() {
  const sections = Array.from(document.querySelectorAll('main > section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.sidebar-link[data-section]'));
  if (sections.length === 0 || navLinks.length === 0) return;

  const validIds = new Set(sections.map((sec) => sec.id));
  let activeId = sections[0].id;
  let suppressSpyUntil = 0;

  const normalizeSectionId = (rawHash) => {
    const cleaned = String(rawHash || '').replace(/^#/, '').trim();
    if (!cleaned) return '';
    const mapped = SECTION_HASH_ALIASES[cleaned] || cleaned;
    return validIds.has(mapped) ? mapped : '';
  };

  const setActiveLink = (id) => {
    if (!id || !validIds.has(id)) return;
    activeId = id;
    navLinks.forEach((link) => {
      const match = link.getAttribute('data-section') === id;
      link.classList.toggle('active', match);
      if (match) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const replaceHashSilently = (id) => {
    if (!id || !window.history || typeof window.history.replaceState !== 'function') return;
    try {
      const targetHash = `#${id}`;
      if (window.location.hash === targetHash) return;
      const url = new URL(window.location.href);
      url.hash = targetHash;
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore in restricted preview environments
    }
  };

  const navigateToSection = (rawId, { pushHistory = false, behavior = 'smooth' } = {}) => {
    const targetId = normalizeSectionId(rawId);
    if (!targetId) return false;
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return false;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    suppressSpyUntil = Date.now() + (behavior === 'smooth' && !prefersReducedMotion ? 750 : 120);
    setActiveLink(targetId);

    if (pushHistory && window.history && typeof window.history.pushState === 'function') {
      try {
        const targetHash = `#${targetId}`;
        if (window.location.hash !== targetHash) {
          const url = new URL(window.location.href);
          url.hash = targetHash;
          window.history.pushState({ section: targetId }, '', `${url.pathname}${url.search}${url.hash}`);
        }
      } catch {
        // Fallback if pushState is blocked
      }
    }

    targetEl.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : behavior,
      block: 'start',
    });
    return true;
  };

  // Intercept internal section anchor links so history, active link, and scroll stay synchronized
  document.addEventListener('click', (event) => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    const targetId = normalizeSectionId(href);
    if (!targetId) return;

    event.preventDefault();
    closeMobileSidebar();
    navigateToSection(targetId, { pushHistory: true, behavior: 'smooth' });
  });

  // Synchronize direct hash changes and browser Back / Forward navigation
  const handleHistoryChange = () => {
    const targetId = normalizeSectionId(window.location.hash) || sections[0].id;
    navigateToSection(targetId, { pushHistory: false, behavior: 'smooth' });
  };

  window.addEventListener('hashchange', handleHistoryChange);
  window.addEventListener('popstate', handleHistoryChange);

  // Scroll-Spy updates active sidebar item & URL hash quietly during manual scrolling
  if ('IntersectionObserver' in window) {
    const visibleRatios = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleRatios.set(entry.target.id, entry.intersectionRatio);
          } else {
            visibleRatios.delete(entry.target.id);
          }
        });

        if (Date.now() < suppressSpyUntil) return;

        let bestId = '';
        let bestRatio = -1;
        visibleRatios.forEach((ratio, id) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        });

        if (bestId && bestId !== activeId) {
          setActiveLink(bestId);
          replaceHashSilently(bestId);
        }
      },
      {
        rootMargin: '-15% 0px -60% 0px',
        threshold: [0.05, 0.2, 0.4, 0.65],
      }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  // Handle initial direct URL hash (e.g. #learning-journey, #portfolio, #labs)
  const initialHashId = normalizeSectionId(window.location.hash);
  if (initialHashId) {
    if (window.location.hash !== `#${initialHashId}`) {
      replaceHashSilently(initialHashId);
    }
    window.requestAnimationFrame(() => {
      navigateToSection(initialHashId, { pushHistory: false, behavior: 'auto' });
    });
  } else {
    setActiveLink(sections[0].id);
  }
}

/* ==========================================================================
   Master Render & Event Wiring
   ========================================================================== */

function renderAllSections() {
  renderHomeSection();
  renderAboutSection();
  renderSkillsSection();
  renderPortfolioControls();
  renderPortfolioGrid();
  renderPlannedRoadmap();
  renderLabsSection();
  renderJourneySection();
  renderCertificationsSection();
  renderExperienceSection();
  renderBlogSection();
}

function bindGlobalEvents() {
  // Language switcher buttons
  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetLang = btn.getAttribute('data-lang');
      if (targetLang) {
        setLanguage(targetLang, { persist: true, updateUrl: true });
      }
    });
  });

  // Theme toggle button
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  // Mobile sidebar controls
  bindMobileSidebar();

  // Portfolio filter & sort selects
  document.getElementById('filter-tech')?.addEventListener('change', (e) => {
    state.portfolioTech = e.target.value;
    renderPortfolioGrid();
  });
  document.getElementById('filter-type')?.addEventListener('change', (e) => {
    state.portfolioType = e.target.value;
    renderPortfolioGrid();
  });
  document.getElementById('filter-status')?.addEventListener('change', (e) => {
    state.portfolioStatus = e.target.value;
    renderPortfolioGrid();
  });
  document.getElementById('filter-year')?.addEventListener('change', (e) => {
    state.portfolioYear = e.target.value;
    renderPortfolioGrid();
  });
  document.getElementById('sort-projects')?.addEventListener('change', (e) => {
    state.portfolioSort = e.target.value;
    renderPortfolioGrid();
  });

  // Certification tabs
  document.querySelectorAll('[data-cert-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-cert-tab');
      if (tab) {
        state.certTab = tab;
        renderCertificationsSection();
      }
    });
  });

  // CV modal trigger (top header button)
  const openCv = () => {
    state.cvLang = state.lang === 'fr' ? 'fr' : 'en';
    const panel = document.getElementById('cv-request-panel');
    if (panel) panel.hidden = true;
    renderCvModalContent();
    openModal('cv-modal');
  };
  document.getElementById('header-cv-btn')?.addEventListener('click', openCv);

  // CV document EN/FR language switcher inside CV modal
  document.querySelectorAll('[data-cv-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cv-lang');
      if (next === 'en' || next === 'fr') {
        state.cvLang = next;
        renderCvModalContent();
      }
    });
  });

  // Share modal triggers
  document.querySelectorAll('.share-trigger-btn').forEach((btn) => {
    btn.addEventListener('click', openShareModal);
  });

  document.getElementById('share-copy-btn')?.addEventListener('click', async () => {
    const input = document.getElementById('share-url-input');
    if (!input) return;
    const ok = await copyToClipboard(input.value);
    if (ok) showToast(t('shareModal.copiedToast'));
  });

  // Delegated modal close handler (X button, backdrop click, Escape key)
  modalController.bindModalDismissEvents(closeMobileSidebar);

  bindContactForm();
  bindCvRequestWorkflow();
}

function init() {
  initFooterYear();

  state.theme = resolveInitialTheme();
  const initialLang = resolveInitialLanguage();

  syncVerifiedProfileLinks();
  initCertificateLightbox(getGalleryContext());
  bindGlobalEvents();
  setLanguage(initialLang, { persist: false, updateUrl: false });
  setupScrollSpy();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
