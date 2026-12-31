/**
 * Shared accessible modal controller used across the homepage and standalone pages.
 * Handles Tab/Shift+Tab focus trapping, focus restoration on close/Escape,
 * body scroll lock, and backdrop clicks.
 */

const FOCUSABLE_SELECTOR = [
  'a[href]:not([hidden])',
  'button:not([disabled]):not([hidden])',
  'input:not([disabled]):not([type="hidden"]):not([hidden])',
  'select:not([disabled]):not([hidden])',
  'textarea:not([disabled]):not([hidden])',
  '[tabindex]:not([tabindex="-1"]):not([hidden])',
].join(', ');

/**
 * @param {Element | null} container
 * @returns {HTMLElement[]}
 */
function getFocusableIn(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    /** @returns {node is HTMLElement} */
    (node) => node instanceof HTMLElement && !node.closest('[hidden]') && node.offsetParent !== null
  );
}

export function createModalController() {
  /** @type {string | null} */
  let activeModalId = null;
  /** @type {Element | null} */
  let lastFocusedElement = null;

  /** @param {HTMLElement | null} activeModal */
  function syncBackgroundInert(activeModal) {
    document.body.classList.toggle('cv-modal-print-protected', Boolean(activeModal && activeModal.id === 'cv-modal'));
    const appShell = document.querySelector('.app-shell');
    const skipLink = document.querySelector('.skip-link');
    const targets = [appShell, skipLink].filter(
      /** @returns {node is HTMLElement} */
      (node) => node instanceof HTMLElement
    );

    targets.forEach((node) => {
      // Never apply inert to an active dialog or any of its ancestors
      if (activeModal && (node === activeModal || node.contains(activeModal))) {
        node.inert = false;
        node.removeAttribute('aria-hidden');
        return;
      }
      if (activeModal) {
        node.inert = true;
        node.setAttribute('aria-hidden', 'true');
      } else {
        node.inert = false;
        node.removeAttribute('aria-hidden');
      }
    });
  }

  function restoreTriggerFocus() {
    if (lastFocusedElement instanceof HTMLElement) {
      const target = lastFocusedElement;
      lastFocusedElement = null;
      if (target.isConnected && !target.closest('[inert]')) {
        target.focus();
      }
    }
  }

  /** @param {string} modalId */
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    if (activeModalId && activeModalId !== modalId) {
      const prev = document.getElementById(activeModalId);
      if (prev) prev.hidden = true;
    } else if (!activeModalId) {
      lastFocusedElement = document.activeElement;
    }

    activeModalId = modalId;
    modal.hidden = false;
    modal.inert = false;
    modal.removeAttribute('aria-hidden');
    document.body.classList.add('modal-open');
    syncBackgroundInert(modal);

    const closeBtn = modal.querySelector('.modal-close-btn');
    if (closeBtn instanceof HTMLElement) {
      closeBtn.focus();
    } else {
      const focusables = getFocusableIn(modal);
      if (focusables[0]) focusables[0].focus();
    }
  }

  /** @param {string} modalId */
  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    modal.hidden = true;
    if (activeModalId === modalId) {
      activeModalId = null;
    }

    const visibleModal =
      Array.from(document.querySelectorAll('.modal-overlay')).find(
        /** @returns {m is HTMLElement} */
        (m) => m instanceof HTMLElement && !m.hidden
      ) || null;

    if (!visibleModal) {
      document.body.classList.remove('modal-open');
      syncBackgroundInert(null);
      restoreTriggerFocus();
    } else {
      activeModalId = visibleModal.id || activeModalId;
      syncBackgroundInert(visibleModal);
    }
  }

  function closeAllModals() {
    const overlays = Array.from(document.querySelectorAll('.modal-overlay')).filter(
      /** @returns {m is HTMLElement} */
      (m) => m instanceof HTMLElement
    );
    const hadOpen = Boolean(activeModalId) || overlays.some((m) => !m.hidden);
    overlays.forEach((modal) => {
      modal.hidden = true;
    });
    activeModalId = null;
    document.body.classList.remove('modal-open');
    syncBackgroundInert(null);
    if (hadOpen) {
      restoreTriggerFocus();
    }
  }

  /** @param {(() => void) | null} [onEscape] */
  function bindModalDismissEvents(onEscape = null) {
    document.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return;
      const closeBtn = event.target.closest('[data-close-modal]');
      if (closeBtn) {
        const modalId = closeBtn.getAttribute('data-close-modal');
        if (modalId) closeModal(modalId);
        return;
      }

      if (event.target.classList.contains('modal-overlay') && event.target.id) {
        closeModal(event.target.id);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const hadModal = Boolean(activeModalId);
        closeAllModals();
        if (!hadModal && typeof onEscape === 'function') {
          onEscape();
        }
        return;
      }

      if (event.key === 'Tab' && activeModalId) {
        const modal = document.getElementById(activeModalId);
        if (!modal || modal.hidden) return;
        const focusables = getFocusableIn(modal);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !modal.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !modal.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  return {
    openModal,
    closeModal,
    closeAllModals,
    bindModalDismissEvents,
    getActiveModalId: () => activeModalId,
  };
}
