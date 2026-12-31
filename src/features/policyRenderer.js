import { clearNode, el, safeExternalLink, safeHref } from '../utils/safeDom.js';
import { SITE_CONFIG } from '../config/site.config.js';

/**
 * Renders structured multilingual Privacy Policy or Legal Notice sections using safe DOM nodes.
 * Zero innerHTML; all external links are validated and given rel="noopener noreferrer".
 */
export function renderPolicyDocument(containerId, pageKey, { t, getLang }) {
  const container = document.getElementById(containerId);
  if (!container) return;
  clearNode(container);

  const sections = t(`${pageKey}.sections`);
  const ownerConfirmation = t(`${pageKey}.ownerConfirmation`);
  const lang = getLang();

  const appendCard = (section, isNotice = false) => {
    if (!section || typeof section !== 'object') return;
    const card = el('article', isNotice ? 'policy-card policy-card--notice' : 'policy-card');
    if (section.title) {
      card.appendChild(el('h2', '', section.title));
    }

    if (Array.isArray(section.paragraphs)) {
      section.paragraphs.forEach((text) => {
        card.appendChild(el('p', '', text));
      });
    }

    if (Array.isArray(section.items) && section.items.length > 0) {
      const ul = el('ul');
      section.items.forEach((itemText) => {
        ul.appendChild(el('li', '', itemText));
      });
      card.appendChild(ul);
    }

    if (section.footer) {
      card.appendChild(el('p', '', section.footer));
    }

    if (Array.isArray(section.links) && section.links.length > 0) {
      const row = el('div', 'policy-links-row');
      section.links.forEach((linkDef) => {
        if (!linkDef || !linkDef.href || !linkDef.label) return;
        if (linkDef.internal) {
          const safeUrl = safeHref(linkDef.href);
          if (!safeUrl) return;
          const anchor = el('a', 'btn btn-secondary btn-sm', linkDef.label);
          const isHtmlRoute = safeUrl.endsWith('/');
          if (isHtmlRoute && lang && lang !== SITE_CONFIG.defaultLang) {
            anchor.href = `${safeUrl}?lang=${encodeURIComponent(lang)}`;
          } else {
            anchor.href = safeUrl;
          }
          if (isHtmlRoute) {
            anchor.setAttribute('data-preserve-lang', '');
            anchor.setAttribute('data-base-href', safeUrl);
          }
          row.appendChild(anchor);
        } else {
          const ext = safeExternalLink(linkDef.href, linkDef.label, 'btn btn-secondary btn-sm');
          if (ext) row.appendChild(ext);
        }
      });
      if (row.childNodes.length > 0) {
        card.appendChild(row);
      }
    }

    container.appendChild(card);
  };

  if (Array.isArray(sections)) {
    sections.forEach((sec) => appendCard(sec, false));
  }

  if (ownerConfirmation && typeof ownerConfirmation === 'object') {
    appendCard(ownerConfirmation, true);
  }
}
