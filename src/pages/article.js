import { SITE_CONFIG } from '../config/site.config.js';
import {
  applyStaticTranslations,
  createTranslator,
  loadLanguageDictionary,
  persistLanguagePreference,
  resolveInitialLanguage,
  syncExternalLinkHints,
  syncLanguageButtons,
} from '../shared/i18n.js';
import { applyTheme as applySharedTheme, resolveInitialTheme } from '../shared/theme.js';
import { createModalController } from '../shared/modal.js';
import {
  bindMobileSidebar,
  closeMobileSidebar,
  initFooterYear,
  showToast,
  syncVerifiedProfileLinks,
} from '../shared/shell.js';
import { syncInternalLanguageLinks } from '../shared/pageBootstrap.js';
import { bindShareModalEvents } from '../features/shareModal.js';
import { copyToClipboard } from '../utils/safeDom.js';

/** @type {Record<string, { copy: string; copied: string; toast: string }>} */
const CODE_COPY_LABELS = {
  en: { copy: 'Copy code', copied: 'Copied', toast: 'Code copied to clipboard.' },
  fr: { copy: 'Copier le code', copied: 'Copié', toast: 'Code copié dans le presse-papiers.' },
  pt: { copy: 'Copiar código', copied: 'Copiado', toast: 'Código copiado para a área de transferência.' },
};

const VALID_CONTENT_TYPES = new Set(['blog', 'projects', 'labs']);

function initArticlePage() {
  const docEl = document.documentElement;
  const rawContentType = (docEl.getAttribute('data-content-type') || 'blog').toLowerCase();
  const contentType = VALID_CONTENT_TYPES.has(rawContentType) ? rawContentType : 'blog';
  const articleLang = (docEl.getAttribute('data-article-lang') || SITE_CONFIG.defaultLang).toLowerCase();
  const articleSlug = docEl.getAttribute('data-article-slug') || '';
  const availableLangs = (docEl.getAttribute('data-available-langs') || articleLang)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => SITE_CONFIG.supportedLangs.includes(s));

  const state = {
    lang: SITE_CONFIG.supportedLangs.includes(articleLang) ? articleLang : SITE_CONFIG.defaultLang,
    theme: resolveInitialTheme(),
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
   * @param {string} nextTheme
   * @param {boolean} [persist]
   */
  const applyTheme = (nextTheme, persist = false) => {
    state.theme = applySharedTheme(nextTheme, { persist, t });
  };

  /** @param {string} requestedLang */
  const updateTranslationFallbackNotice = (requestedLang) => {
    const noticeEl = document.getElementById('translation-fallback-notice');
    const textEl = document.getElementById('translation-fallback-text');
    if (!noticeEl || !textEl) return;

    const needsFallback = requestedLang !== articleLang && !availableLangs.includes(requestedLang);
    if (!needsFallback) {
      noticeEl.hidden = true;
      return;
    }

    const nativeLabel = SITE_CONFIG.locales[articleLang]?.nativeLabel || articleLang.toUpperCase();
    const fallbackCopy = t('pages.translation.fallbackNotice');
    const origLabel = t('pages.translation.originalLanguage');
    textEl.textContent = `${fallbackCopy} (${origLabel}: ${nativeLabel})`;
    noticeEl.hidden = false;
  };

  /**
   * @param {string} nextLang
   * @param {boolean} [persist]
   * @param {boolean} [announce]
   */
  const applyUiLanguage = async (nextLang, persist = false, announce = false) => {
    if (!SITE_CONFIG.supportedLangs.includes(nextLang)) return;
    const requestSeq = ++languageSwitchSeq;
    const loadedDict = await loadLanguageDictionary(nextLang);
    if (requestSeq !== languageSwitchSeq) return;
    if (!loadedDict) return;

    state.lang = persistLanguagePreference(nextLang, { persist, updateUrl: false });
    const uiHtmlLang = SITE_CONFIG.locales[state.lang]?.htmlLang || state.lang;
    const articleHtmlLang = SITE_CONFIG.locales[articleLang]?.htmlLang || articleLang;
    document.documentElement.lang = uiHtmlLang;

    const articleNode = document.querySelector('article');
    if (articleNode) {
      if (state.lang !== articleLang) {
        articleNode.setAttribute('lang', articleHtmlLang);
      } else {
        articleNode.removeAttribute('lang');
      }
    }

    syncLanguageButtons(state.lang);
    applyStaticTranslations(t);
    syncInternalLanguageLinks(state.lang);
    updateTranslationFallbackNotice(state.lang);
    applyTheme(state.theme, false);
    syncExternalLinkHints(t);

    if (announce) {
      const msg = t('a11y.languageChanged');
      if (msg) showToast(msg);
    }
  };

  initFooterYear();
  syncVerifiedProfileLinks();
  bindMobileSidebar();
  modalController.bindModalDismissEvents(() => closeMobileSidebar({ restoreFocus: true }));
  bindShareModalEvents(ctx);

  // Language switcher: navigate to sibling static translation if published, else update UI chrome
  document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetLang = btn.getAttribute('data-lang');
      if (!targetLang || !SITE_CONFIG.supportedLangs.includes(targetLang)) return;

      persistLanguagePreference(targetLang, { persist: true, updateUrl: false });
      if (targetLang !== articleLang && articleSlug && availableLangs.includes(targetLang)) {
        window.location.href = `../../../${encodeURIComponent(targetLang)}/${encodeURIComponent(contentType)}/${encodeURIComponent(articleSlug)}/`;
        return;
      }
      void applyUiLanguage(targetLang, false, true);
    });
  });

  // Theme toggle
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
  });

  // Copy article direct URL button
  document.getElementById('article-copy-url-btn')?.addEventListener('click', async () => {
    const cleanUrl = window.location.href.split('#')[0];
    const ok = await copyToClipboard(cleanUrl);
    if (ok) showToast(t('shareModal.copiedToast'));
  });

  // Accessible Copy Code buttons on all fenced code blocks
  document.querySelectorAll('button[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const block = btn.closest('.article-code-block');
      const codeNode = block ? block.querySelector('pre code') : null;
      if (!codeNode) return;
      const labels = CODE_COPY_LABELS[state.lang] || CODE_COPY_LABELS.en;
      const ok = await copyToClipboard(codeNode.textContent || '');
      if (ok) {
        const previous = btn.textContent;
        btn.textContent = labels.copied;
        btn.classList.add('is-copied');
        showToast(labels.toast);
        window.setTimeout(() => {
          btn.textContent = previous || labels.copy;
          btn.classList.remove('is-copied');
        }, 1800);
      }
    });
  });

  // Sync theme and language if restored from bfcache via browser Back/Forward
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    const latestTheme = resolveInitialTheme();
    if (latestTheme !== state.theme) {
      applyTheme(latestTheme, false);
    }
    const latestLang = resolveInitialLanguage();
    if (latestLang !== state.lang) {
      void applyUiLanguage(latestLang, false, false);
    }
  });

  void applyUiLanguage(state.lang, false);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initArticlePage);
} else {
  initArticlePage();
}
