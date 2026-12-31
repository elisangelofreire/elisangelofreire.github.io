import { SITE_CONFIG } from '../config/site.config.js';
import {
  applyStaticTranslations,
  createTranslator,
  loadLanguageDictionary,
  persistLanguagePreference,
  resolveInitialLanguage,
  syncExternalLinkHints,
  syncLanguageButtons,
  updateDocumentMetadata,
} from './i18n.js';
import { applyTheme as applySharedTheme, resolveInitialTheme } from './theme.js';
import { createModalController } from './modal.js';
import {
  bindMobileSidebar,
  closeMobileSidebar,
  initFooterYear,
  showToast,
  syncVerifiedProfileLinks,
} from './shell.js';
import { bindShareModalEvents } from '../features/shareModal.js';

/**
 * Synchronizes active language query (?lang=fr|pt) across internal relative page links
 * marked with `data-preserve-lang` while keeping clean URLs for default English.
 * @param {string} lang
 */
export function syncInternalLanguageLinks(lang) {
  document.querySelectorAll('a[data-preserve-lang]').forEach((anchor) => {
    const baseHref = anchor.getAttribute('data-base-href') || anchor.getAttribute('href') || '';
    if (!anchor.hasAttribute('data-base-href')) {
      anchor.setAttribute('data-base-href', baseHref);
    }
    if (!baseHref || baseHref.startsWith('http://') || baseHref.startsWith('https://') || baseHref.startsWith('mailto:')) {
      return;
    }

    const [pathAndQuery, hashPart] = baseHref.split('#');
    const cleanPath = (pathAndQuery || '').split('?')[0];
    const query = lang && lang !== SITE_CONFIG.defaultLang ? `?lang=${encodeURIComponent(lang)}` : '';
    const hash = hashPart ? `#${hashPart}` : '';
    anchor.setAttribute('href', `${cleanPath}${query}${hash}`);
  });
}

/**
 * Synchronizes discreet RSS feed links (`a[data-rss-link]`) with the active language.
 * @param {string} lang
 */
export function syncRssLinks(lang) {
  document.querySelectorAll('a[data-rss-link]').forEach((anchor) => {
    const prefix = anchor.getAttribute('data-rss-prefix') || '';
    const feedPath = SITE_CONFIG.seo?.rssFeeds?.[lang] || SITE_CONFIG.seo?.rssFeeds?.en || 'rss/en.xml';
    anchor.setAttribute('href', `${prefix}${feedPath}`);
  });
}

/**
 * @typedef {{
 *   lang: string;
 *   theme: string;
 *   cvLang: string;
 * }} StandalonePageState
 *
 * @typedef {{
 *   getLang: () => string;
 *   t: (key: string) => any;
 *   openModal: (modalId: string) => void;
 *   closeModal: (modalId: string) => void;
 *   modalController: ReturnType<typeof createModalController>;
 * }} StandalonePageContext
 */

/**
 * Binds shared shell controls (footer year, verified links, mobile drawer, modal dismiss,
 * share modal, language switcher, theme toggle, and bfcache/popstate re-synchronization).
 * Reused by both homepage (`src/main.js`) and standalone MPA pages (`initStandalonePage`).
 * @param {{
 *   state: { lang: string; theme: string };
 *   ctx: StandalonePageContext;
 *   onSelectLanguage: (lang: string, options?: { persist?: boolean; updateUrl?: boolean; announce?: boolean }) => Promise<void> | void;
 *   onApplyTheme: (theme: string, persist?: boolean) => void;
 * }} options
 */
export function bindCommonShellControls({ state, ctx, onSelectLanguage, onApplyTheme }) {
  initFooterYear();
  syncVerifiedProfileLinks();
  bindMobileSidebar();
  ctx.modalController.bindModalDismissEvents(() => closeMobileSidebar({ restoreFocus: true }));
  bindShareModalEvents(ctx);

  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetLang = btn.getAttribute('data-lang');
      if (targetLang) {
        void onSelectLanguage(targetLang, { persist: true, updateUrl: true, announce: true });
      }
    });
  });

  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    onApplyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
  });

  // Keep language & theme consistent across browser Back/Forward (bfcache & history)
  const syncStateFromBrowser = () => {
    const latestTheme = resolveInitialTheme();
    const latestLang = resolveInitialLanguage();
    if (latestTheme !== state.theme) {
      onApplyTheme(latestTheme, false);
    }
    if (latestLang !== state.lang) {
      void onSelectLanguage(latestLang, { persist: false, updateUrl: false });
    }
  };

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) syncStateFromBrowser();
  });
  window.addEventListener('popstate', syncStateFromBrowser);
}

/**
 * Shared page initializer for standalone directory pages (/blog/, /projects/, /labs/, /cv/, /privacy/, /legal/).
 * Preserves EN/FR/PT preference, dark mode, sidebar drawer, modals, and share workflow.
 * @param {{
 *   routeKey: string;
 *   onRender?: (state: StandalonePageState, ctx: StandalonePageContext) => void;
 *   onBindEvents?: (state: StandalonePageState, ctx: StandalonePageContext) => void;
 * }} options
 */
export function initStandalonePage({ routeKey, onRender, onBindEvents }) {
  /** @type {StandalonePageState} */
  const state = {
    lang: SITE_CONFIG.defaultLang,
    theme: 'light',
    cvLang: 'en',
  };

  let languageSwitchSeq = 0;

  const modalController = createModalController();
  const t = createTranslator(() => state.lang);

  const ctx = {
    getLang: () => state.lang,
    t,
    openModal: modalController.openModal,
    closeModal: modalController.closeModal,
    modalController,
  };

  /**
   * @param {string} theme
   * @param {boolean} [persist]
   */
  const applyTheme = (theme, persist = false) => {
    state.theme = applySharedTheme(theme, { persist, t });
  };

  const buildPageMeta = () => {
    const title = t(`pages.directory.${routeKey}.pageTitle`) || t('pageTitle');
    const description = t(`pages.directory.${routeKey}.metaDescription`) || t('metaDescription');
    const base = SITE_CONFIG.publicSiteUrl.replace(/\/+$/, '');
    const routeSegment = SITE_CONFIG.routes[routeKey] || '';
    const canonicalBase = routeSegment ? `${base}/${routeSegment}/` : `${base}/`;
    return { title, description, canonicalBase };
  };

  /**
   * @param {string} nextLang
   * @param {{ persist?: boolean; updateUrl?: boolean; announce?: boolean }} [options]
   */
  const setLanguage = async (nextLang, { persist = false, updateUrl = false, announce = false } = {}) => {
    if (!SITE_CONFIG.supportedLangs.includes(nextLang)) return;
    const requestSeq = ++languageSwitchSeq;
    const loadedDict = await loadLanguageDictionary(nextLang);
    if (requestSeq !== languageSwitchSeq) return;
    if (!loadedDict) return;

    state.lang = persistLanguagePreference(nextLang, { persist, updateUrl });
    state.cvLang = state.lang === 'fr' ? 'fr' : 'en';

    const meta = buildPageMeta();
    updateDocumentMetadata(state.lang, {
      title: meta.title,
      description: meta.description,
    });

    syncLanguageButtons(state.lang);
    applyStaticTranslations(t);
    syncInternalLanguageLinks(state.lang);
    syncRssLinks(state.lang);
    applyTheme(state.theme, false);

    if (typeof onRender === 'function') {
      onRender(state, ctx);
    }

    syncExternalLinkHints(t);

    if (announce) {
      const msg = t('a11y.languageChanged');
      if (msg) showToast(msg);
    }
  };

  const bootstrap = () => {
    state.theme = resolveInitialTheme();
    const initialLang = resolveInitialLanguage();

    bindCommonShellControls({
      state,
      ctx,
      onSelectLanguage: setLanguage,
      onApplyTheme: applyTheme,
    });

    if (typeof onBindEvents === 'function') {
      onBindEvents(state, ctx);
    }

    void setLanguage(initialLang, { persist: false, updateUrl: false });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}
