import { closeMobileSidebar } from '../shared/shell.js';

/** @type {Record<string, string>} */
const SECTION_HASH_ALIASES = {
  journey: 'learning-journey',
};

/**
 * Synchronizes homepage section anchor navigation, browser history (Back/Forward),
 * and IntersectionObserver scroll-spy across all 10 homepage sections.
 */
export function setupScrollSpy() {
  const sections = Array.from(document.querySelectorAll('main > section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.sidebar-link[data-section]'));
  if (sections.length === 0 || navLinks.length === 0) return;

  const validIds = new Set(sections.map((sec) => sec.id));
  let activeId = sections[0].id;
  let suppressSpyUntil = 0;

  /** @param {string} rawHash */
  const normalizeSectionId = (rawHash) => {
    const cleaned = String(rawHash || '').replace(/^#/, '').trim();
    if (!cleaned) return '';
    const mapped = SECTION_HASH_ALIASES[cleaned] || cleaned;
    return validIds.has(mapped) ? mapped : '';
  };

  /** @param {string} id */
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

  /** @param {string} id */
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

  /**
   * @param {string} rawId
   * @param {{ pushHistory?: boolean; behavior?: ScrollBehavior }} [options]
   */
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

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    const targetId = normalizeSectionId(href);
    if (!targetId) return;

    event.preventDefault();
    closeMobileSidebar();
    navigateToSection(targetId, { pushHistory: true, behavior: 'smooth' });
  });

  const handleHistoryChange = () => {
    const targetId = normalizeSectionId(window.location.hash) || sections[0].id;
    navigateToSection(targetId, { pushHistory: false, behavior: 'smooth' });
  };

  window.addEventListener('hashchange', handleHistoryChange);
  window.addEventListener('popstate', handleHistoryChange);

  if ('IntersectionObserver' in window) {
    /** @type {Map<string, number>} */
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
