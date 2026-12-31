import { SITE_CONFIG } from './config/site.config.js';
import { clearNode, el } from './utils/safeDom.js';
import {
  applyStaticTranslations,
  createTranslator,
  loadLanguageDictionary,
  persistLanguagePreference,
  resolveInitialLanguage,
  syncExternalLinkHints,
  syncLanguageButtons,
  updateDocumentMetadata,
} from './shared/i18n.js';
import { applyTheme as applySharedTheme, resolveInitialTheme } from './shared/theme.js';
import { createModalController } from './shared/modal.js';
import { showToast } from './shared/shell.js';
import {
  bindCommonShellControls,
  syncInternalLanguageLinks,
  syncRssLinks,
} from './shared/pageBootstrap.js';
import {
  bindPortfolioFilterEvents,
  openProjectCaseStudy,
  renderPlannedRoadmap,
  renderPortfolioControls,
  renderPortfolioGrid,
} from './features/portfolioRenderer.js';
import { renderLabsSection } from './features/labsRenderer.js';
import { renderBlogSection } from './features/blogRenderer.js';
import {
  renderAboutSection,
  renderCertificationsSection,
  renderExperienceSection,
  renderHomeSection,
  renderJourneySection,
  renderSkillsSection,
} from './features/homeSectionsRenderer.js';
import { bindContactForm } from './features/contactForm.js';
import { setupScrollSpy } from './features/scrollSpy.js';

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

let languageSwitchSeq = 0;

/** @type {Promise<typeof import('./features/cvRenderer.js')> | null} */
let cvRendererPromise = null;
/** @type {typeof import('./features/cvRenderer.js') | null} */
let cvRendererModule = null;
let cvWorkflowBound = false;

/** @type {Record<string, { loading: string; error: string; fallbackLink: string }>} */
const CV_LAZY_COPY = {
  en: {
    loading: 'Loading CV preview…',
    error: 'Unable to load the interactive CV preview right now.',
    fallbackLink: 'Open dedicated CV page',
  },
  fr: {
    loading: 'Chargement de l’aperçu du CV…',
    error: 'Impossible de charger l’aperçu interactif du CV pour le moment.',
    fallbackLink: 'Ouvrir la page CV dédiée',
  },
  pt: {
    loading: 'A carregar a pré-visualização do CV…',
    error: 'Não foi possível carregar a pré-visualização interativa do CV neste momento.',
    fallbackLink: 'Abrir página dedicada do CV',
  },
};

const t = createTranslator(() => state.lang);

function getShellContext() {
  return {
    getLang: () => state.lang,
    t,
    openModal,
    closeModal,
    modalController,
  };
}

function getFeatureContext() {
  return {
    ...getShellContext(),
    basePrefix: './',
    onOpenCaseStudy: (/** @type {any} */ project) => openProjectCaseStudy(project, getFeatureContext()),
  };
}

/**
 * Loads `cvRenderer.js` lazily on first CV interaction on the homepage.
 * Caches the in-flight/resolved promise to prevent duplicate downloads, and clears
 * the cached promise on error so subsequent clicks can retry cleanly.
 * @returns {Promise<typeof import('./features/cvRenderer.js')>}
 */
async function loadCvRendererModule() {
  if (cvRendererModule) return cvRendererModule;
  if (!cvRendererPromise) {
    cvRendererPromise = import('./features/cvRenderer.js')
      .then((mod) => {
        cvRendererModule = mod;
        return mod;
      })
      .catch((error) => {
        cvRendererPromise = null;
        throw error;
      });
  }
  return cvRendererPromise;
}

/**
 * @param {string} theme
 * @param {boolean} [persist]
 */
function applyTheme(theme, persist = false) {
  state.theme = applySharedTheme(theme, { persist, t });
}

function renderAllSections() {
  const ctx = getFeatureContext();
  renderHomeSection(ctx);
  renderAboutSection(t);
  renderSkillsSection(state.lang, t);
  renderPortfolioControls(state, ctx);
  renderPortfolioGrid(state, ctx);
  renderPlannedRoadmap(ctx);
  renderLabsSection(state, ctx);
  renderJourneySection(state.lang, t);
  renderCertificationsSection(state, t);
  renderExperienceSection(state.lang, t);
  renderBlogSection(state, ctx, { limit: 3, basePrefix: './' });
}

/**
 * @param {string} nextLang
 * @param {{ persist?: boolean; updateUrl?: boolean; announce?: boolean }} [options]
 */
async function setLanguage(nextLang, { persist = false, updateUrl = false, announce = false } = {}) {
  if (!SITE_CONFIG.supportedLangs.includes(nextLang)) return;
  const requestSeq = ++languageSwitchSeq;
  const loadedDict = await loadLanguageDictionary(nextLang);
  if (requestSeq !== languageSwitchSeq) return;
  if (!loadedDict) return;

  state.lang = persistLanguagePreference(nextLang, { persist, updateUrl });
  state.cvLang = state.lang === 'fr' ? 'fr' : 'en';

  updateDocumentMetadata(state.lang);
  syncLanguageButtons(state.lang);
  applyStaticTranslations(t);
  syncInternalLanguageLinks(state.lang);
  syncRssLinks(state.lang);
  applyTheme(state.theme, false);
  renderAllSections();
  syncExternalLinkHints(t);
  if (modalController.getActiveModalId() === 'cv-modal' && cvRendererModule) {
    cvRendererModule.renderCvContent(state);
  }
  if (announce) {
    const msg = t('a11y.languageChanged');
    if (msg) showToast(msg);
  }
}

async function openCvModal() {
  state.cvLang = state.lang === 'fr' ? 'fr' : 'en';
  const panel = document.getElementById('cv-request-panel');
  if (panel) panel.hidden = true;
  document.getElementById('cv-request-toggle-btn')?.setAttribute('aria-expanded', 'false');

  const sheet = document.getElementById('cv-preview-sheet');
  const lazyCopy = CV_LAZY_COPY[state.lang] || CV_LAZY_COPY.en;

  if (!cvRendererModule && sheet) {
    sheet.setAttribute('aria-busy', 'true');
    clearNode(sheet);
    sheet.appendChild(el('p', 'cv-doc-text', lazyCopy.loading));
  }

  openModal('cv-modal');

  try {
    const mod = await loadCvRendererModule();
    if (!cvWorkflowBound) {
      mod.bindCvRequestWorkflow(state, getFeatureContext(), {
        blockPrintAlways: false,
        isCvModalActive: () => modalController.getActiveModalId() === 'cv-modal',
      });
      cvWorkflowBound = true;
    }
    mod.renderCvContent(state);
    sheet?.removeAttribute('aria-busy');
  } catch (error) {
    console.warn('[cv] Failed to load CV module:', error);
    if (sheet) {
      sheet.removeAttribute('aria-busy');
      clearNode(sheet);
      sheet.appendChild(el('p', 'cv-doc-text', lazyCopy.error));
      const fallbackHref =
        state.lang === SITE_CONFIG.defaultLang ? './cv/' : `./cv/?lang=${encodeURIComponent(state.lang)}`;
      const link = el('a', 'inline-link', lazyCopy.fallbackLink);
      link.setAttribute('href', fallbackHref);
      sheet.appendChild(link);
    }
  }
}

function bindHomepageEvents() {
  bindCommonShellControls({
    state,
    ctx: getShellContext(),
    onSelectLanguage: setLanguage,
    onApplyTheme: applyTheme,
  });

  bindPortfolioFilterEvents(state, () => {
    renderPortfolioGrid(state, getFeatureContext(), { announce: true });
    syncExternalLinkHints(t);
  });

  document.querySelectorAll('[data-cert-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-cert-tab');
      if (tab) {
        state.certTab = tab;
        renderCertificationsSection(state, t, { announce: true });
        syncExternalLinkHints(t);
      }
    });
  });

  document.getElementById('header-cv-btn')?.addEventListener('click', () => {
    void openCvModal();
  });

  bindContactForm(state, t);
}

function init() {
  state.theme = resolveInitialTheme();
  const initialLang = resolveInitialLanguage();

  bindHomepageEvents();
  void setLanguage(initialLang, { persist: false, updateUrl: false });
  setupScrollSpy();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
