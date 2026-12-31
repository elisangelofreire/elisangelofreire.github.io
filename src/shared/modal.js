/**
 * Shared accessible modal controller used across the homepage and standalone pages.
 * Handles focus return, body scroll lock, backdrop clicks, and Escape key dismissal.
 */
export function createModalController() {
  let activeModalId = null;
  let lastFocusedElement = null;

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    if (activeModalId && activeModalId !== modalId) {
      closeModal(activeModalId);
    }

    lastFocusedElement = document.activeElement;
    activeModalId = modalId;
    modal.hidden = false;
    document.body.classList.add('modal-open');

    const closeBtn = modal.querySelector('.modal-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    modal.hidden = true;
    if (activeModalId === modalId) {
      activeModalId = null;
    }

    const anyVisible = Array.from(document.querySelectorAll('.modal-overlay')).some((m) => !m.hidden);
    if (!anyVisible) {
      document.body.classList.remove('modal-open');
      if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
      }
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach((modal) => {
      modal.hidden = true;
    });
    activeModalId = null;
    document.body.classList.remove('modal-open');
  }

  function bindModalDismissEvents(onEscape = null) {
    document.addEventListener('click', (event) => {
      const closeBtn = event.target.closest('[data-close-modal]');
      if (closeBtn) {
        const modalId = closeBtn.getAttribute('data-close-modal');
        if (modalId) closeModal(modalId);
        return;
      }

      if (event.target.classList && event.target.classList.contains('modal-overlay')) {
        closeModal(event.target.id);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeAllModals();
        if (typeof onEscape === 'function') onEscape();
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
