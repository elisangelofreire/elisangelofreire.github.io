import { SITE_CONFIG } from '../config/site.config.js';
import { copyToClipboard } from '../utils/safeDom.js';
import { showToast } from '../shared/shell.js';

function getShareableUrl(lang) {
  try {
    const url = new URL(window.location.href);
    url.hash = '';
    if (lang === SITE_CONFIG.defaultLang) {
      url.searchParams.delete('lang');
    } else {
      url.searchParams.set('lang', lang);
    }
    return url.toString();
  } catch {
    return SITE_CONFIG.publicSiteUrl;
  }
}

function openShareModal(ctx) {
  const { getLang, t, openModal } = ctx;
  const shareUrl = getShareableUrl(getLang());
  const shareText = t('shareModal.shareText');

  const urlInput = document.getElementById('share-url-input');
  if (urlInput instanceof HTMLInputElement) urlInput.value = shareUrl;

  const linkedinLink = document.getElementById('share-linkedin-link');
  if (linkedinLink instanceof HTMLAnchorElement) {
    linkedinLink.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  }

  const emailLink = document.getElementById('share-email-link');
  if (emailLink instanceof HTMLAnchorElement) {
    const body = `${shareText}\n\n${shareUrl}`;
    emailLink.href = `mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(body)}`;
  }

  openModal('share-modal');
}

export function bindShareModalEvents(ctx) {
  const { t } = ctx;

  document.querySelectorAll('.share-trigger-btn').forEach((btn) => {
    btn.addEventListener('click', () => openShareModal(ctx));
  });

  document.getElementById('share-copy-btn')?.addEventListener('click', async () => {
    const input = document.getElementById('share-url-input');
    if (!(input instanceof HTMLInputElement)) return;
    const ok = await copyToClipboard(input.value);
    if (ok) showToast(t('shareModal.copiedToast'));
  });
}
