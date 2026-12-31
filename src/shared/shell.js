import { SITE_CONFIG } from '../config/site.config.js';
import { safeHref } from '../utils/safeDom.js';

let toastTimer = null;

/**
 * Displays a transient accessible toast notification.
 */
export function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast || !message) return;

  toast.textContent = message;
  toast.hidden = false;

  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

const MOBILE_DRAWER_QUERY = '(max-width: 1023px)';

function isMobileDrawerViewport() {
  return typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_DRAWER_QUERY).matches;
}

/**
 * Synchronizes inert, aria-hidden, and dialog attributes on the sidebar and workspace
 * so the closed mobile drawer is unreachable by keyboard focus and never inert on desktop.
 */
export function syncSidebarAccessibilityState() {
  const sidebar = document.getElementById('sidebar');
  const workspace = document.querySelector('.workspace');
  const skipLink = document.querySelector('.skip-link');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (!sidebar) return;

  const isMobile = isMobileDrawerViewport();
  const isOpen = sidebar.classList.contains('is-open');

  if (!isMobile) {
    // Desktop layout: sidebar is always visible and never a modal drawer
    if (isOpen) {
      sidebar.classList.remove('is-open');
      if (backdrop) backdrop.hidden = true;
      document.body.classList.remove('drawer-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
    sidebar.inert = false;
    sidebar.removeAttribute('aria-hidden');
    sidebar.removeAttribute('role');
    sidebar.removeAttribute('aria-modal');

    if (workspace instanceof HTMLElement) {
      workspace.inert = false;
      workspace.removeAttribute('aria-hidden');
    }
    if (skipLink instanceof HTMLElement && !document.body.classList.contains('modal-open')) {
      skipLink.inert = false;
      skipLink.removeAttribute('aria-hidden');
    }
    return;
  }

  if (isOpen) {
    // Mobile drawer open: sidebar is active dialog; workspace behind it is inert
    sidebar.inert = false;
    sidebar.removeAttribute('aria-hidden');
    sidebar.setAttribute('role', 'dialog');
    sidebar.setAttribute('aria-modal', 'true');

    if (workspace instanceof HTMLElement) {
      workspace.inert = true;
      workspace.setAttribute('aria-hidden', 'true');
    }
    if (skipLink instanceof HTMLElement) {
      skipLink.inert = true;
      skipLink.setAttribute('aria-hidden', 'true');
    }
  } else {
    // Mobile drawer closed: sidebar is off-screen and completely inert to keyboard/AT
    sidebar.inert = true;
    sidebar.setAttribute('aria-hidden', 'true');
    sidebar.removeAttribute('role');
    sidebar.removeAttribute('aria-modal');

    if (workspace instanceof HTMLElement) {
      workspace.inert = false;
      workspace.removeAttribute('aria-hidden');
    }
    if (skipLink instanceof HTMLElement && !document.body.classList.contains('modal-open')) {
      skipLink.inert = false;
      skipLink.removeAttribute('aria-hidden');
    }
  }
}

/**
 * Opens the mobile navigation drawer and moves keyboard focus inside.
 */
function openMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (!sidebar || !backdrop || !isMobileDrawerViewport()) return;

  sidebar.classList.add('is-open');
  backdrop.hidden = false;
  document.body.classList.add('drawer-open');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
  syncSidebarAccessibilityState();

  const closeBtn = document.getElementById('sidebar-close-btn');
  if (closeBtn && typeof closeBtn.focus === 'function') {
    closeBtn.focus();
  }
}

/**
 * Closes the mobile navigation drawer and restores focus to the menu trigger when appropriate.
 */
export function closeMobileSidebar({ restoreFocus = false } = {}) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (!sidebar || !backdrop) return;

  const wasOpen = sidebar.classList.contains('is-open');
  sidebar.classList.remove('is-open');
  backdrop.hidden = true;
  document.body.classList.remove('drawer-open');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  syncSidebarAccessibilityState();

  if (wasOpen && restoreFocus && menuBtn && typeof menuBtn.focus === 'function' && !menuBtn.closest('[inert]')) {
    menuBtn.focus();
  }
}

/**
 * Binds standard mobile sidebar controls, resize synchronization, tooltip Escape dismissal,
 * and drawer focus cycling across all pages.
 */
export function bindMobileSidebar() {
  syncSidebarAccessibilityState();

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia(MOBILE_DRAWER_QUERY);
    const onViewportChange = () => syncSidebarAccessibilityState();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onViewportChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onViewportChange);
    }
  }

  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', () => {
    closeMobileSidebar({ restoreFocus: true });
  });
  document.getElementById('sidebar-backdrop')?.addEventListener('click', () => {
    closeMobileSidebar({ restoreFocus: true });
  });
  document.querySelectorAll('.sidebar-link').forEach((link) => {
    link.addEventListener('click', () => closeMobileSidebar({ restoreFocus: false }));
  });

  // Dismiss custom tooltips on Escape (WCAG 1.4.13) and re-enable on blur/mouseleave
  document.querySelectorAll('[data-tooltip]').forEach((node) => {
    const resetDismiss = () => node.classList.remove('tooltip-dismissed');
    node.addEventListener('mouseleave', resetDismiss);
    node.addEventListener('blur', resetDismiss);
  });

  // Keep Tab navigation within the mobile drawer while open and allow Escape to dismiss tooltips
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const hoveredOrFocused = document.querySelectorAll('[data-tooltip]:hover, [data-tooltip]:focus-visible');
      hoveredOrFocused.forEach((node) => node.classList.add('tooltip-dismissed'));
      return;
    }

    if (event.key !== 'Tab') return;
    const sidebar = document.getElementById('sidebar');
    if (!sidebar || !sidebar.classList.contains('is-open')) return;

    const focusables = Array.from(
      sidebar.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(
      /** @returns {node is HTMLElement} */
      (node) => node instanceof HTMLElement && node.offsetParent !== null
    );
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey) {
      if (document.activeElement === first || !sidebar.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !sidebar.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  });
}

/**
 * Synchronizes verified external profile links from SITE_CONFIG.
 */
export function syncVerifiedProfileLinks() {
  const linkMap = [
    ['hero-github-btn', SITE_CONFIG.githubProfileUrl],
    ['sidebar-github-link', SITE_CONFIG.githubProfileUrl],
    ['sidebar-linkedin-link', SITE_CONFIG.linkedinUrl],
    ['sidebar-credly-link', SITE_CONFIG.credlyUrl],
  ];
  linkMap.forEach(([id, rawUrl]) => {
    const node = document.getElementById(id);
    const validated = safeHref(rawUrl);
    if (node && validated) {
      node.setAttribute('href', validated);
    }
  });
}

/**
 * Updates the footer copyright year safely.
 */
export function initFooterYear() {
  const yearNode = document.getElementById('footer-year');
  if (yearNode) {
    yearNode.textContent = String(Math.max(2026, new Date().getFullYear()));
  }
}
