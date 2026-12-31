/**
 * Interactive Certificate Gallery & Lightbox Module
 * - Zero innerHTML, zero third-party viewers, zero right-click blocking.
 * - Strict relative asset validation & strict HTTPS verification links.
 * - Amazon-style desktop hover magnification lens + adjacent enlarged preview.
 * - Full keyboard, mouse, and mobile touch Lightbox (zoom, pan, pinch, double-tap, swipe, fullscreen).
 */

import {
  clearNode,
  el,
  pickLocale,
  safeHttpsUrl,
  safeRelativeAssetPath,
} from '../utils/safeDom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;
const ZOOM_STEP = 0.5;

const failedCertificateIds = new Set();

let lightboxCtx = null;
let lightboxRefs = null;
let activeFlyout = null;

const viewerState = {
  isOpen: false,
  certList: [],
  certIndex: 0,
  imageIndex: 0,
  scale: 1,
  tx: 0,
  ty: 0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginTx: 0,
  dragOriginTy: 0,
  pinchStartDist: 0,
  pinchStartScale: 1,
  touchStartX: 0,
  touchStartY: 0,
  lastTapTime: 0,
  triggerEl: null,
  savedScrollY: 0,
};

function createSvgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
  return node;
}

/**
 * Accessible inline SVG diploma/certificate medal icon (zero innerHTML).
 */
export function createCertificateIconSvg(className = 'cert-svg-icon') {
  const svg = createSvgNode('svg', {
    class: className,
    viewBox: '0 0 24 24',
    width: '24',
    height: '24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.appendChild(createSvgNode('rect', { x: '3', y: '4', width: '18', height: '13', rx: '2' }));
  svg.appendChild(createSvgNode('line', { x1: '7', y1: '8.5', x2: '13', y2: '8.5' }));
  svg.appendChild(createSvgNode('line', { x1: '7', y1: '12', x2: '11', y2: '12' }));
  svg.appendChild(createSvgNode('circle', { cx: '16.5', cy: '11.5', r: '2.5' }));
  svg.appendChild(createSvgNode('path', { d: 'M15.2 13.8L14.5 20l2-1.3 2 1.3-.7-6.2' }));
  return svg;
}

function createZoomBadgeIcon() {
  const svg = createSvgNode('svg', {
    viewBox: '0 0 24 24',
    width: '15',
    height: '15',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.appendChild(createSvgNode('circle', { cx: '11', cy: '11', r: '7' }));
  svg.appendChild(createSvgNode('line', { x1: '20', y1: '20', x2: '16.2', y2: '16.2' }));
  svg.appendChild(createSvgNode('line', { x1: '11', y1: '8', x2: '11', y2: '14' }));
  svg.appendChild(createSvgNode('line', { x1: '8', y1: '11', x2: '14', y2: '11' }));
  return svg;
}

/**
 * Extracts validated relative image entries for a certificate (single image + multi-image gallery).
 */
export function getCertificateImages(cert) {
  if (!cert || typeof cert !== 'object') return [];
  const items = [];
  const seenFull = new Set();

  const pushEntry = (fullRaw, thumbRaw, captionRaw) => {
    const full = safeRelativeAssetPath(fullRaw);
    const thumb = safeRelativeAssetPath(thumbRaw) || full;
    if (!full || seenFull.has(full)) return;
    seenFull.add(full);
    items.push({
      full,
      thumb,
      caption: captionRaw || null,
    });
  };

  if (cert.image || cert.thumbnail) {
    pushEntry(cert.image || cert.thumbnail, cert.thumbnail || cert.image, null);
  }

  if (Array.isArray(cert.gallery)) {
    cert.gallery.forEach((entry) => {
      if (typeof entry === 'string') {
        pushEntry(entry, entry, null);
      } else if (entry && typeof entry === 'object') {
        pushEntry(entry.image || entry.src, entry.thumbnail || entry.thumb || entry.image || entry.src, entry.caption);
      }
    });
  }

  return items;
}

/**
 * Strict display gate:
 * - Published & explicitly marked imageAvailable: true
 * - Valid relative image path exists
 * - Did not fail loading in this session
 * - In-progress credentials NEVER show a certificate image unless explicitly opted in
 */
export function canDisplayCertificateImage(cert) {
  if (!cert || cert.published !== true || cert.imageAvailable !== true) return false;
  if (failedCertificateIds.has(cert.id)) return false;
  if (cert.status === 'in-progress' && cert.allowInProgressPreview !== true) return false;
  return getCertificateImages(cert).length > 0;
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function supportsDesktopHoverZoom() {
  if (prefersReducedMotion()) return false;
  if (window.innerWidth < 1024) return false;
  if (!window.matchMedia) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function ensureFlyoutElement() {
  if (activeFlyout && document.body.contains(activeFlyout.root)) {
    return activeFlyout;
  }
  const root = el('div', 'cert-zoom-flyout');
  root.setAttribute('aria-hidden', 'true');
  root.hidden = true;

  const img = document.createElement('img');
  img.className = 'cert-zoom-flyout-img';
  img.alt = '';
  img.decoding = 'async';
  root.appendChild(img);

  const caption = el('div', 'cert-zoom-flyout-caption');
  root.appendChild(caption);

  document.body.appendChild(root);
  activeFlyout = { root, img, caption };
  return activeFlyout;
}

export function hideHoverZoomPreview() {
  if (activeFlyout) {
    activeFlyout.root.hidden = true;
    activeFlyout.root.classList.remove('is-visible');
  }
}

function attachDesktopHoverZoom(thumbBtn, thumbImg, lensEl, fullSrc, titleText) {
  const ZOOM_FACTOR = 2.25;
  let flyoutLoadedSrc = '';

  const positionFlyout = (rect) => {
    const flyout = ensureFlyoutElement();
    const panelWidth = Math.min(440, Math.round(window.innerWidth * 0.34));
    const panelHeight = Math.min(340, Math.round(window.innerHeight * 0.44));
    const gap = 16;

    let left = rect.right + gap;
    if (left + panelWidth > window.innerWidth - 16) {
      left = rect.left - panelWidth - gap;
    }
    if (left < 16) {
      return null;
    }

    let top = rect.top + rect.height / 2 - panelHeight / 2;
    top = Math.max(16, Math.min(window.innerHeight - panelHeight - 16, top));

    flyout.root.style.width = `${panelWidth}px`;
    flyout.root.style.height = `${panelHeight}px`;
    flyout.root.style.left = `${Math.round(left)}px`;
    flyout.root.style.top = `${Math.round(top)}px`;
    return { flyout, panelWidth, panelHeight };
  };

  const updateMagnifier = (clientX, clientY) => {
    if (!supportsDesktopHoverZoom()) {
      lensEl.classList.remove('is-active');
      hideHoverZoomPreview();
      return;
    }

    const rect = thumbImg.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const placed = positionFlyout(rect);
    if (!placed) {
      lensEl.classList.remove('is-active');
      hideHoverZoomPreview();
      return;
    }

    const { flyout, panelWidth, panelHeight } = placed;
    if (flyoutLoadedSrc !== fullSrc) {
      flyout.img.src = fullSrc;
      flyout.caption.textContent = titleText;
      flyoutLoadedSrc = fullSrc;
    }

    const lensW = Math.max(54, Math.round(rect.width / ZOOM_FACTOR));
    const lensH = Math.max(40, Math.round(rect.height / ZOOM_FACTOR));
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));

    const lensLeft = Math.max(0, Math.min(rect.width - lensW, relX - lensW / 2));
    const lensTop = Math.max(0, Math.min(rect.height - lensH, relY - lensH / 2));

    lensEl.style.width = `${lensW}px`;
    lensEl.style.height = `${lensH}px`;
    lensEl.style.transform = `translate3d(${Math.round(lensLeft)}px, ${Math.round(lensTop)}px, 0)`;
    lensEl.classList.add('is-active');

    const ratioX = rect.width > lensW ? lensLeft / (rect.width - lensW) : 0.5;
    const ratioY = rect.height > lensH ? lensTop / (rect.height - lensH) : 0.5;

    const scaledW = panelWidth * ZOOM_FACTOR;
    const scaledH = panelHeight * ZOOM_FACTOR;
    const offsetX = -ratioX * (scaledW - panelWidth);
    const offsetY = -ratioY * (scaledH - panelHeight);

    flyout.img.style.width = `${Math.round(scaledW)}px`;
    flyout.img.style.height = `${Math.round(scaledH)}px`;
    flyout.img.style.transform = `translate3d(${Math.round(offsetX)}px, ${Math.round(offsetY)}px, 0)`;

    flyout.root.hidden = false;
    flyout.root.classList.add('is-visible');
  };

  thumbBtn.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    updateMagnifier(event.clientX, event.clientY);
  });

  thumbBtn.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    updateMagnifier(event.clientX, event.clientY);
  });

  thumbBtn.addEventListener('pointerleave', () => {
    lensEl.classList.remove('is-active');
    hideHoverZoomPreview();
  });

  thumbBtn.addEventListener('blur', () => {
    lensEl.classList.remove('is-active');
    hideHoverZoomPreview();
  });
}

function createPlaceholderMedia(cert, ctx) {
  const box = el('div', 'cert-thumb-placeholder');
  box.setAttribute('aria-label', ctx.t('certifications.certificateIconLabel'));
  box.setAttribute('role', 'img');

  const iconWrap = el('div', 'cert-placeholder-emblem');
  iconWrap.appendChild(createCertificateIconSvg('cert-placeholder-svg'));
  box.appendChild(iconWrap);

  const catLabel = ctx.t(`certifications.categories.${cert.category}`) || cert.category;
  box.appendChild(el('span', 'cert-placeholder-cat', catLabel));

  if (cert.level) {
    box.appendChild(el('span', 'cert-placeholder-level', cert.level));
  }
  return box;
}

function createExternalInlineLink(label, rawUrl, className) {
  const validUrl = safeHttpsUrl(rawUrl);
  if (!validUrl) {
    return el('span', `${className}--text`, label);
  }
  const link = el('a', className, label);
  link.href = validUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

/**
 * Builds a compact, minimalist, recruiter-friendly certification card.
 * - No images, thumbnails, large icons, placeholders, or redundant badges.
 * - Top left: certification type; top right: completion year (or active/planned period).
 * - Inline clickable Institution / Platform links + discreet external View Certificate ↗ link.
 */
export function createCertificateCard(cert, ctx) {
  const lang = ctx.getLang();
  const titleText = pickLocale(cert.title, lang);
  const statusKey = cert.status || 'completed';

  const typeLabel =
    (cert.type && ctx.t(`certifications.types.${cert.type}`)) ||
    ctx.t(`certifications.categories.${cert.category}`) ||
    cert.category ||
    '';

  let dateLabel = '';
  if (cert.issueDate) {
    dateLabel = String(cert.issueDate);
  } else if (statusKey === 'in-progress') {
    dateLabel = ctx.t('certifications.statuses.in-progress') || 'In progress';
  } else if (cert.target) {
    dateLabel = pickLocale(cert.target, lang);
  } else if (statusKey === 'planned') {
    dateLabel = ctx.t('certifications.statuses.planned') || 'Planned';
  } else if (cert.level) {
    dateLabel = String(cert.level);
  }

  const card = el('article', 'credential-card');
  card.dataset.certId = cert.id;

  // Top row: certification type (left) + completion year / period (right)
  const top = el('div', 'credential-top');
  if (typeLabel) {
    top.appendChild(el('span', 'credential-kind', typeLabel));
  }
  if (dateLabel) {
    top.appendChild(el('span', 'credential-date', dateLabel));
  }
  card.appendChild(top);

  // Title
  card.appendChild(el('h3', 'credential-title', titleText));

  // Inline issuing institution & learning platform (clickable when official URLs exist)
  const issuerName = (cert.issuer || '').trim();
  const platformName = (cert.platform || '').trim();
  const hasDistinctPlatform =
    Boolean(platformName) && platformName.toLowerCase() !== issuerName.toLowerCase();

  if (issuerName || platformName) {
    const sourceLine = el('p', 'credential-issuer');

    if (issuerName && hasDistinctPlatform) {
      sourceLine.appendChild(createExternalInlineLink(issuerName, cert.institutionUrl, 'credential-source-link'));
      sourceLine.appendChild(el('span', 'credential-source-sep', ' / '));
      sourceLine.appendChild(createExternalInlineLink(platformName, cert.courseUrl, 'credential-source-link'));
    } else if (issuerName) {
      const singleUrl = safeHttpsUrl(cert.courseUrl) || safeHttpsUrl(cert.institutionUrl);
      sourceLine.appendChild(createExternalInlineLink(issuerName, singleUrl, 'credential-source-link'));
    } else if (platformName) {
      sourceLine.appendChild(createExternalInlineLink(platformName, cert.courseUrl, 'credential-source-link'));
    }

    card.appendChild(sourceLine);
  } else if (cert.cefrLevel) {
    const cefrText = pickLocale(cert.cefrLevel, lang);
    if (cefrText) {
      card.appendChild(el('p', 'credential-issuer', cefrText));
    }
  }

  // Ongoing course note (only when populated)
  if (cert.currentCourse) {
    const currentCourseText = pickLocale(cert.currentCourse, lang);
    if (currentCourseText) {
      card.appendChild(el('p', 'credential-course-note', currentCourseText));
    }
  }

  // Concise description
  const summaryText = pickLocale(cert.summary, lang);
  if (summaryText) {
    card.appendChild(el('p', 'credential-summary', summaryText));
  }

  // Discreet external links (hidden for ongoing/planned courses or missing URLs)
  if (statusKey === 'completed') {
    const linksRow = el('div', 'credential-links');

    const certUrl = safeHttpsUrl(cert.certificateUrl);
    if (certUrl) {
      const certLink = el('a', 'credential-external-link', ctx.t('certifications.actions.viewCertificate'));
      certLink.href = certUrl;
      certLink.target = '_blank';
      certLink.rel = 'noopener noreferrer';
      linksRow.appendChild(certLink);
    }

    const verifyUrl = safeHttpsUrl(cert.credentialUrl);
    if (verifyUrl) {
      const verifyLink = el('a', 'credential-external-link', ctx.t('certifications.actions.verifyCredential'));
      verifyLink.href = verifyUrl;
      verifyLink.target = '_blank';
      verifyLink.rel = 'noopener noreferrer';
      linksRow.appendChild(verifyLink);
    }

    if (linksRow.children.length > 0) {
      card.appendChild(linksRow);
    }
  }

  return card;
}

/* ==========================================================================
   INTERACTIVE LIGHTBOX
   ========================================================================== */

function clampPan() {
  if (!lightboxRefs) return;
  if (viewerState.scale <= 1) {
    viewerState.tx = 0;
    viewerState.ty = 0;
    return;
  }
  const stageRect = lightboxRefs.stage.getBoundingClientRect();
  const maxX = Math.max(0, (stageRect.width * (viewerState.scale - 1)) / 2 + 80);
  const maxY = Math.max(0, (stageRect.height * (viewerState.scale - 1)) / 2 + 80);
  viewerState.tx = Math.max(-maxX, Math.min(maxX, viewerState.tx));
  viewerState.ty = Math.max(-maxY, Math.min(maxY, viewerState.ty));
}

function applyImageTransform() {
  if (!lightboxRefs) return;
  clampPan();
  lightboxRefs.img.style.transform = `translate3d(${Math.round(viewerState.tx)}px, ${Math.round(viewerState.ty)}px, 0) scale(${viewerState.scale.toFixed(2)})`;
  lightboxRefs.zoomReadout.textContent = `${Math.round(viewerState.scale * 100)}%`;
  lightboxRefs.stage.classList.toggle('is-zoomed', viewerState.scale > 1.01);
  lightboxRefs.zoomOutBtn.disabled = viewerState.scale <= MIN_ZOOM + 0.01;
  lightboxRefs.zoomInBtn.disabled = viewerState.scale >= MAX_ZOOM - 0.01;
  lightboxRefs.resetBtn.disabled = Math.abs(viewerState.scale - 1) < 0.01 && viewerState.tx === 0 && viewerState.ty === 0;
}

function setZoom(nextScale) {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextScale));
  viewerState.scale = clamped;
  if (clamped <= 1) {
    viewerState.tx = 0;
    viewerState.ty = 0;
  }
  applyImageTransform();
}

function resetZoom() {
  viewerState.scale = 1;
  viewerState.tx = 0;
  viewerState.ty = 0;
  applyImageTransform();
}

function updateFullscreenButtonLabel() {
  if (!lightboxRefs || !lightboxCtx) return;
  const isFs = document.fullscreenElement === lightboxRefs.panel;
  const label = isFs
    ? lightboxCtx.t('certifications.lightbox.exitFullscreen')
    : lightboxCtx.t('certifications.lightbox.fullscreen');
  lightboxRefs.fullscreenBtn.setAttribute('aria-label', label);
  lightboxRefs.fullscreenBtn.title = label;
  lightboxRefs.fullscreenBtn.textContent = isFs ? '⤢' : '⛶';
}

function renderActiveLightboxCertificate() {
  if (!lightboxRefs || !lightboxCtx) return;
  const cert = viewerState.certList[viewerState.certIndex];
  if (!cert) {
    closeCertificateLightbox();
    return;
  }

  const lang = lightboxCtx.getLang();
  const titleText = pickLocale(cert.title, lang);
  const images = getCertificateImages(cert);
  if (viewerState.imageIndex >= images.length) {
    viewerState.imageIndex = 0;
  }
  const activeImg = images[viewerState.imageIndex];

  lightboxRefs.title.textContent = titleText;
  resetZoom();

  // Image stage
  lightboxRefs.fallbackBox.hidden = true;
  lightboxRefs.img.hidden = false;

  if (activeImg) {
    lightboxRefs.img.src = activeImg.full;
    lightboxRefs.img.alt = `${lightboxCtx.t('certifications.imageAlt')} ${titleText}`;
  } else {
    lightboxRefs.img.hidden = true;
    lightboxRefs.fallbackBox.hidden = false;
  }

  // Multi-image counter & thumbnail strip
  clearNode(lightboxRefs.thumbsStrip);
  if (images.length > 1) {
    const counterText = lightboxCtx
      .t('certifications.lightbox.imageOf')
      .replace('{current}', String(viewerState.imageIndex + 1))
      .replace('{total}', String(images.length));
    lightboxRefs.imageCounter.textContent = counterText;
    lightboxRefs.imageCounter.hidden = false;
    lightboxRefs.thumbsStrip.hidden = false;

    images.forEach((imgItem, idx) => {
      const btn = el('button', `lightbox-thumb-btn${idx === viewerState.imageIndex ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-label', `${titleText} (${idx + 1}/${images.length})`);
      const thumbImg = document.createElement('img');
      thumbImg.src = imgItem.thumb;
      thumbImg.alt = '';
      thumbImg.loading = 'lazy';
      btn.appendChild(thumbImg);
      btn.addEventListener('click', () => {
        viewerState.imageIndex = idx;
        renderActiveLightboxCertificate();
      });
      lightboxRefs.thumbsStrip.appendChild(btn);
    });
  } else {
    lightboxRefs.imageCounter.hidden = true;
    lightboxRefs.thumbsStrip.hidden = true;
  }

  // Certificate navigation visibility
  const multiCert = viewerState.certList.length > 1 || images.length > 1;
  lightboxRefs.prevBtn.hidden = !multiCert;
  lightboxRefs.nextBtn.hidden = !multiCert;

  // Verified metadata panel
  clearNode(lightboxRefs.metaWrap);
  const metaHeader = el('div', 'lightbox-meta-badges');
  const catLabel = lightboxCtx.t(`certifications.categories.${cert.category}`) || cert.category;
  const statusLabel = lightboxCtx.t(`certifications.statuses.${cert.status || 'completed'}`);
  metaHeader.appendChild(el('span', 'lightbox-badge', catLabel));
  metaHeader.appendChild(el('span', 'lightbox-badge lightbox-badge--gold', statusLabel));
  if (cert.level) {
    metaHeader.appendChild(el('span', 'lightbox-badge', cert.level));
  }
  lightboxRefs.metaWrap.appendChild(metaHeader);

  const infoItems = [];
  if (cert.issuer) infoItems.push(`${lightboxCtx.t('certifications.fields.issuer')}: ${cert.issuer}`);
  if (cert.platform) infoItems.push(`${lightboxCtx.t('certifications.fields.platform')}: ${cert.platform}`);
  if (cert.issueDate) infoItems.push(`${lightboxCtx.t('certifications.fields.completedDate')}: ${cert.issueDate}`);
  if (cert.expirationDate) infoItems.push(`${lightboxCtx.t('certifications.fields.expirationDate')}: ${cert.expirationDate}`);

  if (infoItems.length > 0) {
    lightboxRefs.metaWrap.appendChild(el('p', 'lightbox-meta-line', infoItems.join(' · ')));
  }

  const verifiedUrl = safeHttpsUrl(cert.credentialUrl);
  if (verifiedUrl) {
    const link = el('a', 'btn btn-secondary btn-sm lightbox-verify-link', lightboxCtx.t('certifications.actions.verifyCredential'));
    link.href = verifiedUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    lightboxRefs.metaWrap.appendChild(link);
  }

  lightboxRefs.keyboardHint.textContent = lightboxCtx.t('certifications.lightbox.keyboardHint');
}

function stepNavigation(direction) {
  const cert = viewerState.certList[viewerState.certIndex];
  if (!cert) return;
  const images = getCertificateImages(cert);

  if (direction > 0) {
    if (viewerState.imageIndex < images.length - 1) {
      viewerState.imageIndex += 1;
    } else if (viewerState.certList.length > 1) {
      viewerState.certIndex = (viewerState.certIndex + 1) % viewerState.certList.length;
      viewerState.imageIndex = 0;
    }
  } else if (direction < 0) {
    if (viewerState.imageIndex > 0) {
      viewerState.imageIndex -= 1;
    } else if (viewerState.certList.length > 1) {
      viewerState.certIndex = (viewerState.certIndex - 1 + viewerState.certList.length) % viewerState.certList.length;
      const prevImages = getCertificateImages(viewerState.certList[viewerState.certIndex]);
      viewerState.imageIndex = Math.max(0, prevImages.length - 1);
    }
  }
  renderActiveLightboxCertificate();
}

export function closeCertificateLightbox() {
  if (!viewerState.isOpen || !lightboxRefs) return;

  if (document.fullscreenElement === lightboxRefs.panel && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }

  viewerState.isOpen = false;
  lightboxRefs.root.hidden = true;
  document.body.classList.remove('modal-open');

  if (typeof viewerState.savedScrollY === 'number') {
    window.scrollTo({ top: viewerState.savedScrollY, behavior: 'instant' });
  }
  if (viewerState.triggerEl && typeof viewerState.triggerEl.focus === 'function') {
    viewerState.triggerEl.focus();
  }
  viewerState.triggerEl = null;
}

export function openCertificateLightbox(certId, triggerEl = null) {
  if (!lightboxRefs || !lightboxCtx) return;
  const allCerts = lightboxCtx.getCertificates ? lightboxCtx.getCertificates() : [];
  const viewable = allCerts.filter((c) => canDisplayCertificateImage(c));
  const targetIndex = viewable.findIndex((c) => c.id === certId);
  if (targetIndex === -1) return;

  hideHoverZoomPreview();
  viewerState.certList = viewable;
  viewerState.certIndex = targetIndex;
  viewerState.imageIndex = 0;
  viewerState.savedScrollY = window.scrollY;
  viewerState.triggerEl = triggerEl || document.activeElement;
  viewerState.isOpen = true;

  // Update toolbar aria-labels in current language
  lightboxRefs.closeBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.close'));
  lightboxRefs.zoomInBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.zoomIn'));
  lightboxRefs.zoomOutBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.zoomOut'));
  lightboxRefs.resetBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.resetZoom'));
  lightboxRefs.prevBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.prevCert'));
  lightboxRefs.nextBtn.setAttribute('aria-label', lightboxCtx.t('certifications.lightbox.nextCert'));
  lightboxRefs.fallbackText.textContent = lightboxCtx.t('certifications.lightbox.fallbackNotice');
  updateFullscreenButtonLabel();

  renderActiveLightboxCertificate();

  lightboxRefs.root.hidden = false;
  document.body.classList.add('modal-open');
  lightboxRefs.closeBtn.focus();
}

function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]):not([hidden]), a[href]:not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])'
    )
  ).filter((node) => node.offsetParent !== null);
}

/**
 * Mounts the accessible Lightbox controls & gesture handlers once into `#certificate-lightbox`.
 */
export function initCertificateLightbox(ctx) {
  lightboxCtx = ctx;
  const root = document.getElementById('certificate-lightbox');
  if (!root) return;

  clearNode(root);

  const backdrop = el('div', 'cert-lightbox-backdrop');
  backdrop.addEventListener('click', closeCertificateLightbox);
  root.appendChild(backdrop);

  const panel = el('div', 'cert-lightbox-panel');
  panel.setAttribute('role', 'document');

  // Top bar
  const header = el('div', 'cert-lightbox-header');
  const titleWrap = el('div', 'cert-lightbox-title-wrap');
  const title = el('h2', 'cert-lightbox-title');
  title.id = 'lightbox-title';
  const imageCounter = el('span', 'cert-lightbox-counter');
  imageCounter.hidden = true;
  titleWrap.appendChild(title);
  titleWrap.appendChild(imageCounter);
  header.appendChild(titleWrap);

  const toolbar = el('div', 'cert-lightbox-toolbar');

  const zoomOutBtn = el('button', 'lightbox-ctrl-btn', '−');
  zoomOutBtn.type = 'button';
  zoomOutBtn.addEventListener('click', () => setZoom(viewerState.scale - ZOOM_STEP));

  const zoomReadout = el('span', 'lightbox-zoom-readout', '100%');
  zoomReadout.setAttribute('aria-live', 'polite');

  const zoomInBtn = el('button', 'lightbox-ctrl-btn', '+');
  zoomInBtn.type = 'button';
  zoomInBtn.addEventListener('click', () => setZoom(viewerState.scale + ZOOM_STEP));

  const resetBtn = el('button', 'lightbox-ctrl-btn lightbox-ctrl-btn--text', '1:1');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', resetZoom);

  const fullscreenBtn = el('button', 'lightbox-ctrl-btn', '⛶');
  fullscreenBtn.type = 'button';
  if (!document.fullscreenEnabled) {
    fullscreenBtn.hidden = true;
  } else {
    fullscreenBtn.addEventListener('click', () => {
      if (document.fullscreenElement === panel) {
        document.exitFullscreen().catch(() => {});
      } else if (panel.requestFullscreen) {
        panel.requestFullscreen().catch(() => {});
      }
    });
  }

  const closeBtn = el('button', 'lightbox-ctrl-btn lightbox-ctrl-btn--close', '×');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', closeCertificateLightbox);

  toolbar.appendChild(zoomOutBtn);
  toolbar.appendChild(zoomReadout);
  toolbar.appendChild(zoomInBtn);
  toolbar.appendChild(resetBtn);
  toolbar.appendChild(fullscreenBtn);
  toolbar.appendChild(closeBtn);
  header.appendChild(toolbar);
  panel.appendChild(header);

  // Stage with prev/next arrows and zoomable/pannable image
  const stage = el('div', 'cert-lightbox-stage');

  const prevBtn = el('button', 'lightbox-nav-btn lightbox-nav-btn--prev', '‹');
  prevBtn.type = 'button';
  prevBtn.addEventListener('click', () => stepNavigation(-1));

  const nextBtn = el('button', 'lightbox-nav-btn lightbox-nav-btn--next', '›');
  nextBtn.type = 'button';
  nextBtn.addEventListener('click', () => stepNavigation(1));

  const viewport = el('div', 'cert-lightbox-viewport');
  const img = document.createElement('img');
  img.className = 'cert-lightbox-img';
  img.alt = '';
  img.draggable = false;

  const fallbackBox = el('div', 'cert-lightbox-fallback');
  fallbackBox.hidden = true;
  fallbackBox.appendChild(createCertificateIconSvg('cert-placeholder-svg'));
  const fallbackText = el('p', 'cert-lightbox-fallback-text');
  fallbackBox.appendChild(fallbackText);

  img.addEventListener('error', () => {
    img.hidden = true;
    fallbackBox.hidden = false;
  });

  viewport.appendChild(img);
  viewport.appendChild(fallbackBox);

  stage.appendChild(prevBtn);
  stage.appendChild(viewport);
  stage.appendChild(nextBtn);
  panel.appendChild(stage);

  // Multi-image thumbnail strip
  const thumbsStrip = el('div', 'cert-lightbox-thumbs');
  thumbsStrip.hidden = true;
  panel.appendChild(thumbsStrip);

  // Footer with verified metadata & keyboard hint
  const footer = el('div', 'cert-lightbox-footer');
  const metaWrap = el('div', 'cert-lightbox-meta');
  const keyboardHint = el('p', 'cert-lightbox-hint');
  footer.appendChild(metaWrap);
  footer.appendChild(keyboardHint);
  panel.appendChild(footer);

  root.appendChild(panel);

  lightboxRefs = {
    root,
    panel,
    title,
    imageCounter,
    zoomOutBtn,
    zoomReadout,
    zoomInBtn,
    resetBtn,
    fullscreenBtn,
    closeBtn,
    stage,
    viewport,
    img,
    fallbackBox,
    fallbackText,
    prevBtn,
    nextBtn,
    thumbsStrip,
    metaWrap,
    keyboardHint,
  };

  // Mouse wheel zoom
  viewport.addEventListener(
    'wheel',
    (event) => {
      if (!viewerState.isOpen) return;
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.25 : -0.25;
      setZoom(viewerState.scale + delta);
    },
    { passive: false }
  );

  // Double-click zoom toggle (desktop)
  viewport.addEventListener('dblclick', () => {
    setZoom(viewerState.scale > 1.05 ? 1 : 2);
  });

  // Pointer drag to pan when zoomed
  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return; // handled by touch listeners below
    if (viewerState.scale <= 1.01) return;
    viewerState.isDragging = true;
    viewerState.dragStartX = event.clientX;
    viewerState.dragStartY = event.clientY;
    viewerState.dragOriginTx = viewerState.tx;
    viewerState.dragOriginTy = viewerState.ty;
    viewport.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  });

  viewport.addEventListener('pointermove', (event) => {
    if (!viewerState.isDragging || event.pointerType === 'touch') return;
    viewerState.tx = viewerState.dragOriginTx + (event.clientX - viewerState.dragStartX);
    viewerState.ty = viewerState.dragOriginTy + (event.clientY - viewerState.dragStartY);
    applyImageTransform();
  });

  const endPointerDrag = () => {
    viewerState.isDragging = false;
    stage.classList.remove('is-dragging');
  };
  viewport.addEventListener('pointerup', endPointerDrag);
  viewport.addEventListener('pointercancel', endPointerDrag);

  // Touch gestures: pinch-to-zoom, double-tap zoom, drag-to-pan, swipe navigation
  const getTouchDistance = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  viewport.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length === 2) {
        viewerState.isDragging = false;
        viewerState.pinchStartDist = getTouchDistance(event.touches[0], event.touches[1]);
        viewerState.pinchStartScale = viewerState.scale;
      } else if (event.touches.length === 1) {
        const touch = event.touches[0];
        const now = Date.now();
        if (now - viewerState.lastTapTime < 280) {
          event.preventDefault();
          setZoom(viewerState.scale > 1.05 ? 1 : 2);
          viewerState.lastTapTime = 0;
          return;
        }
        viewerState.lastTapTime = now;
        viewerState.touchStartX = touch.clientX;
        viewerState.touchStartY = touch.clientY;
        if (viewerState.scale > 1.01) {
          viewerState.isDragging = true;
          viewerState.dragStartX = touch.clientX;
          viewerState.dragStartY = touch.clientY;
          viewerState.dragOriginTx = viewerState.tx;
          viewerState.dragOriginTy = viewerState.ty;
        }
      }
    },
    { passive: false }
  );

  viewport.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length === 2 && viewerState.pinchStartDist > 0) {
        event.preventDefault();
        const dist = getTouchDistance(event.touches[0], event.touches[1]);
        const ratio = dist / viewerState.pinchStartDist;
        setZoom(viewerState.pinchStartScale * ratio);
      } else if (event.touches.length === 1 && viewerState.isDragging && viewerState.scale > 1.01) {
        event.preventDefault();
        const touch = event.touches[0];
        viewerState.tx = viewerState.dragOriginTx + (touch.clientX - viewerState.dragStartX);
        viewerState.ty = viewerState.dragOriginTy + (touch.clientY - viewerState.dragStartY);
        applyImageTransform();
      }
    },
    { passive: false }
  );

  viewport.addEventListener('touchend', (event) => {
    if (event.touches.length < 2) {
      viewerState.pinchStartDist = 0;
    }
    if (event.touches.length === 0) {
      const wasDragging = viewerState.isDragging;
      viewerState.isDragging = false;
      if (!wasDragging && viewerState.scale <= 1.01 && event.changedTouches.length === 1) {
        const touch = event.changedTouches[0];
        const dx = touch.clientX - viewerState.touchStartX;
        const dy = touch.clientY - viewerState.touchStartY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          stepNavigation(dx < 0 ? 1 : -1);
        }
      }
    }
  });

  // Keyboard navigation + focus trap
  document.addEventListener('keydown', (event) => {
    if (!viewerState.isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeCertificateLightbox();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepNavigation(-1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepNavigation(1);
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      setZoom(viewerState.scale + ZOOM_STEP);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      setZoom(viewerState.scale - ZOOM_STEP);
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      resetZoom();
      return;
    }
    if (event.key === 'Tab') {
      const focusables = getFocusableElements(panel);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  document.addEventListener('fullscreenchange', updateFullscreenButtonLabel);
  window.addEventListener('scroll', hideHoverZoomPreview, { passive: true });
  window.addEventListener('resize', hideHoverZoomPreview, { passive: true });
}
