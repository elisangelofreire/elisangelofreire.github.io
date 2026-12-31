/**
 * Compact, text-based Certification & Education card renderer.
 * - Zero embedded certificate images, thumbnails, lightboxes, or download buttons.
 * - Strict HTTPS validation for institution, course platform, and external certificate links.
 * - Zero innerHTML (safe DOM node construction only).
 */

import { el, pickLocale, safeHttpsUrl } from '../utils/safeDom.js';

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
 * Creates a discreet external "View Certificate ↗" link for completed credentials
 * that have a configured HTTPS `certificateUrl` (e.g., Google Drive, OneDrive, pCloud).
 * Returns null for ongoing/planned credentials or missing URLs.
 */
export function createExternalCertificateLink(cert, label, className = 'credential-external-link') {
  if (!cert || cert.published !== true || cert.status !== 'completed') return null;
  const certUrl = safeHttpsUrl(cert.certificateUrl);
  if (!certUrl) return null;

  const link = el('a', className, label);
  link.href = certUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

/**
 * Builds a compact, minimalist, recruiter-friendly certification card.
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

    const certLink = createExternalCertificateLink(
      cert,
      ctx.t('certifications.actions.viewCertificate'),
      'credential-external-link'
    );
    if (certLink) {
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
