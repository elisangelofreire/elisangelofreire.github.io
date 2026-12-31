import { SITE_CONFIG } from '../config/site.config.js';

/**
 * Resolves the initial theme from localStorage, falling back to OS prefers-color-scheme
 * on first visit when no explicit user preference has been saved.
 */
export function resolveInitialTheme() {
  try {
    const stored = localStorage.getItem(SITE_CONFIG.storageKeys.theme);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Storage unavailable
  }
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

/**
 * Applies the selected theme to the document root and updates toggle accessibility labels.
 */
export function applyTheme(theme, { persist = false, t = null } = {}) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  document.documentElement.style.colorScheme = normalized;

  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    const isDark = normalized === 'dark';
    btn.setAttribute('aria-pressed', String(isDark));
    if (typeof t === 'function') {
      const label = isDark ? t('a11y.enableLightMode') : t('a11y.enableDarkMode');
      if (label) {
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
      }
    }
  }

  if (persist) {
    try {
      localStorage.setItem(SITE_CONFIG.storageKeys.theme, normalized);
    } catch {
      // Ignore storage error
    }
  }

  return normalized;
}
