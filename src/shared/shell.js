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

/**
 * Opens the mobile navigation drawer.
 */
export function openMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (!sidebar || !backdrop) return;

  sidebar.classList.add('is-open');
  backdrop.hidden = false;
  document.body.classList.add('drawer-open');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
}

/**
 * Closes the mobile navigation drawer.
 */
export function closeMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (!sidebar || !backdrop) return;

  sidebar.classList.remove('is-open');
  backdrop.hidden = true;
  document.body.classList.remove('drawer-open');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
}

/**
 * Binds standard mobile sidebar controls present across the homepage and standalone pages.
 */
export function bindMobileSidebar() {
  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);
  document.querySelectorAll('.sidebar-link').forEach((link) => {
    link.addEventListener('click', () => closeMobileSidebar());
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
