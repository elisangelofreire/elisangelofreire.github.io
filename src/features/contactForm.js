import { SITE_CONFIG } from '../config/site.config.js';
import { copyToClipboard, triggerMailto } from '../utils/safeDom.js';
import { showToast } from '../shared/shell.js';

/**
 * Binds contact form validation, mailto draft assembly, copy-email, and copy-draft actions.
 * @param {{ lastDraftText: string }} state
 * @param {(key: string) => any} t
 */
export function bindContactForm(state, t) {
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

  const fieldConfigs = [
    { inputId: 'contact-name', errorId: 'error-name' },
    { inputId: 'contact-email', errorId: 'error-email' },
    { inputId: 'contact-subject', errorId: 'error-subject' },
    { inputId: 'contact-message', errorId: 'error-message' },
  ];

  /**
   * @param {string} inputId
   * @param {string} errorId
   * @param {string} msg
   */
  const setFieldError = (inputId, errorId, msg) => {
    const input = document.getElementById(inputId);
    const errorNode = document.getElementById(errorId);
    if (errorNode) errorNode.textContent = msg;
    if (input instanceof HTMLElement) {
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
  };

  fieldConfigs.forEach(({ inputId, errorId }) => {
    const input = document.getElementById(inputId);
    input?.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        setFieldError(inputId, errorId, '');
      }
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const nameNode = document.getElementById('contact-name');
    const emailNode = document.getElementById('contact-email');
    const topicSelect = document.getElementById('contact-topic');
    const subjectNode = document.getElementById('contact-subject');
    const messageNode = document.getElementById('contact-message');

    const name = (nameNode instanceof HTMLInputElement ? nameNode.value : '').trim();
    const email = (emailNode instanceof HTMLInputElement ? emailNode.value : '').trim();
    const topicLabel =
      topicSelect instanceof HTMLSelectElement && topicSelect.selectedOptions[0]
        ? topicSelect.selectedOptions[0].textContent || ''
        : '';
    const subject = (subjectNode instanceof HTMLInputElement ? subjectNode.value : '').trim();
    const message = (messageNode instanceof HTMLTextAreaElement ? messageNode.value : '').trim();

    /** @type {HTMLElement | null} */
    let firstInvalid = null;
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!name) {
      setFieldError('contact-name', 'error-name', t('contact.form.errors.name'));
      if (!firstInvalid && nameNode instanceof HTMLElement) firstInvalid = nameNode;
    } else {
      setFieldError('contact-name', 'error-name', '');
    }

    if (!emailPattern.test(email)) {
      setFieldError('contact-email', 'error-email', t('contact.form.errors.email'));
      if (!firstInvalid && emailNode instanceof HTMLElement) firstInvalid = emailNode;
    } else {
      setFieldError('contact-email', 'error-email', '');
    }

    if (!subject) {
      setFieldError('contact-subject', 'error-subject', t('contact.form.errors.subject'));
      if (!firstInvalid && subjectNode instanceof HTMLElement) firstInvalid = subjectNode;
    } else {
      setFieldError('contact-subject', 'error-subject', '');
    }

    if (message.length < 10) {
      setFieldError('contact-message', 'error-message', t('contact.form.errors.message'));
      if (!firstInvalid && messageNode instanceof HTMLElement) firstInvalid = messageNode;
    } else {
      setFieldError('contact-message', 'error-message', '');
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const fullSubject = `[Portfolio] ${subject}`;
    const bodyText = `From: ${name} (${email})\nTopic: ${topicLabel}\n\n${message}`;
    const mailtoHref = `mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(fullSubject)}&body=${encodeURIComponent(bodyText)}`;

    state.lastDraftText = `To: ${SITE_CONFIG.email}\nSubject: ${fullSubject}\n\n${bodyText}`;

    const statusBox = document.getElementById('form-status');
    const statusText = document.getElementById('form-status-text');
    const fallbackLink = document.getElementById('mailto-fallback-link');
    if (statusText) statusText.textContent = t('contact.form.readyMessage');
    if (fallbackLink instanceof HTMLAnchorElement) fallbackLink.href = mailtoHref;
    if (statusBox) statusBox.hidden = false;

    triggerMailto(mailtoHref);
  });
}
