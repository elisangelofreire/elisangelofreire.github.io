import { SITE_CONFIG } from '../config/site.config.js';
import certificationsData from '../data/certifications.json';
import experienceData from '../data/experience.json';
import { clearNode, copyToClipboard, el, pickLocale, safeHref, triggerMailto } from '../utils/safeDom.js';
import { showToast } from '../shared/shell.js';

/**
 * Curated CV document copy in English and French (strictly no phone number or date of birth).
 */
const CV_DOCUMENT_COPY = {
  en: {
    role: 'Cybersecurity Analyst in Training · Security Operations · Linux · Azure Cloud Security',
    contactLine:
      'Marseille, France · elisfreire1@gmail.com · github.com/elisangelofreire · linkedin.com/in/elisângelo-freire-elisfreire1 · credly.com/users/elisangelo-afonseca-freire',
    statementHeading: 'Professional Statement & Career Objective',
    statement:
      'Career-transitioning cybersecurity professional with hands-on experience in IT support, Windows and Linux workstation maintenance, endpoint protection, malware removal, data recovery, network troubleshooting, LAN/RJ45 maintenance, and security awareness training. Former Portuguese teacher, academic coordinator, class tutor, and IT trainer with over nine years in education. Completed the Google AI Professional Certificate and Accelerate Your Job Search with AI; currently pursuing the Google Cybersecurity Professional Certificate (Assets, Threats, and Vulnerabilities). Immediate objective: Junior Cybersecurity Analyst, SOC Analyst Tier 1, IT Security Technician, or Information Security Analyst. Long-term objective: Cloud Security Engineer specializing in Microsoft Azure.',
    transferableHeading: 'Transferable Skills',
    transferableSkills: [
      'Analytical assessment of user requests, operational incidents, and recurring issues',
      'Clear written documentation, structured communication, and training delivery (9+ years in education)',
      'Calm prioritization and stress management under unpredictable situations',
      'Multidisciplinary teamwork, academic coordination, autonomy, and accountability',
      'Self-directed technical learning, persistence, and adaptability across environments',
    ],
    technicalHeading: 'Technical Skills',
    technicalSkills: [
      'Operating Systems: Ubuntu, Linux Mint, Fedora, openSUSE, Windows installation & maintenance',
      'Security & SOC Practice: System hardening, endpoint protection, malware removal, data recovery, containerized Wazuh SIEM & Linux auditd home lab',
      'Networking: Client/enterprise LAN support, connectivity troubleshooting, RJ45 cable maintenance',
      'Web, Scripting & Containers: HTML5, CSS3, JavaScript, Bash fundamentals, Docker/LXD/LXC familiarity, Git & GitHub',
      'AI & Productivity: Responsible AI workflows (Google AI Professional Certificate), LibreOffice & Microsoft Office',
    ],
    experienceHeading: 'Professional Experience',
    certificationsHeading: 'Certifications & Technical Education',
    languagesHeading: 'Languages (CEFR)',
    privacyFooter:
      'Read-only web preview (personal phone number and date of birth intentionally omitted). Request authorized access for the official English or French PDF.',
  },
  fr: {
    role: 'Analyste Cybersécurité en Formation · Opérations de sécurité · Linux · Sécurité Cloud Azure',
    contactLine:
      'Marseille, France · elisfreire1@gmail.com · github.com/elisangelofreire · linkedin.com/in/elisângelo-freire-elisfreire1 · credly.com/users/elisangelo-afonseca-freire',
    statementHeading: 'Profil Professionnel & Objectif de Carrière',
    statement:
      'Professionnel en reconversion vers la cybersécurité fort d’une expérience pratique en support informatique, maintenance de postes Windows et Linux, protection des endpoints, suppression de malwares, récupération de données, dépannage réseau, maintenance LAN/RJ45 et sensibilisation à la sécurité. Ancien enseignant de portugais, coordinateur pédagogique, tuteur de classe et formateur informatique avec plus de neuf ans d’expérience. Titulaire du Google AI Professional Certificate et du cours Accelerate Your Job Search with AI ; actuellement en cours sur le Google Cybersecurity Professional Certificate (module Assets, Threats, and Vulnerabilities). Objectif immédiat : Analyste Cybersécurité Junior, Analyste SOC Niveau 1, Technicien Sécurité IT ou Analyste Sécurité de l’Information. Objectif à long terme : Ingénieur Sécurité Cloud Microsoft Azure.',
    transferableHeading: 'Compétences Transférables',
    transferableSkills: [
      'Analyse des besoins, diagnostic structuré et mise en place de plans d’action adaptés',
      'Communication claire, rédaction documentaire et animation de formations (9+ ans en éducation)',
      'Gestion du stress et priorisation sereine face aux situations imprévues',
      'Travail en équipe multidisciplinaire, coordination pédagogique, autonomie et sens des responsabilités',
      'Curiosité technique autodidacte, rigueur, persévérance et capacité d’adaptation',
    ],
    technicalHeading: 'Compétences Techniques',
    technicalSkills: [
      'Systèmes d’exploitation : Ubuntu, Linux Mint, Fedora, openSUSE, installation et maintenance Windows',
      'Sécurité & Pratique SOC : Durcissement système, protection des endpoints, suppression de malwares, récupération de données, laboratoire domestique Wazuh SIEM conteneurisé & Linux auditd',
      'Réseaux : Support LAN client/entreprise, diagnostic de connectivité, maintenance de câbles RJ45',
      'Web, Scripts & Conteneurs : HTML5, CSS3, JavaScript, bases du shell Bash, familiarité Docker/LXD/LXC, Git & GitHub',
      'IA & Bureautique : Flux IA responsables (Google AI Professional Certificate), LibreOffice & Microsoft Office',
    ],
    experienceHeading: 'Expériences Professionnelles',
    certificationsHeading: 'Certifications & Formations',
    languagesHeading: 'Langues (CECRL)',
    privacyFooter:
      'Aperçu web en lecture seule (numéro de téléphone et date de naissance volontairement omis). Demandez un accès autorisé pour recevoir le CV officiel au format PDF (FR ou EN).',
  },
};

export function renderCvContent(state) {
  const cvLang = state.cvLang === 'fr' ? 'fr' : 'en';
  const copy = CV_DOCUMENT_COPY[cvLang];
  const fileCfg = SITE_CONFIG.cvFiles[cvLang] || { directUrl: '', cloudRequestUrl: '' };

  document.querySelectorAll('[data-cv-lang]').forEach((btn) => {
    const active = btn.getAttribute('data-cv-lang') === cvLang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const directLink = document.getElementById('cv-direct-download-link');
  const requestBtn = document.getElementById('cv-request-toggle-btn');
  const requestPanel = document.getElementById('cv-request-panel');
  const cloudLink = document.getElementById('cv-cloud-link');

  const safeDirect = safeHref(fileCfg.directUrl);
  if (directLink instanceof HTMLAnchorElement && requestBtn) {
    if (safeDirect) {
      directLink.href = safeDirect;
      directLink.hidden = false;
      requestBtn.hidden = true;
      requestBtn.setAttribute('aria-expanded', 'false');
      if (requestPanel) requestPanel.hidden = true;
    } else {
      directLink.hidden = true;
      requestBtn.hidden = false;
    }
  }

  if (cloudLink instanceof HTMLAnchorElement) {
    const safeCloud = safeHref(fileCfg.cloudRequestUrl);
    if (safeCloud) {
      cloudLink.href = safeCloud;
      cloudLink.hidden = false;
    } else {
      cloudLink.hidden = true;
    }
  }

  const sheet = document.getElementById('cv-preview-sheet');
  if (!sheet) return;
  clearNode(sheet);

  const isInModal = Boolean(sheet.closest('#cv-modal'));
  const nameTag = isInModal ? 'h3' : 'h2';
  const sectionHeadingTag = isInModal ? 'h4' : 'h3';

  const header = el('div', 'cv-doc-header');
  header.appendChild(el(nameTag, 'cv-doc-name', SITE_CONFIG.fullName));
  header.appendChild(el('p', 'cv-doc-role', copy.role));
  header.appendChild(el('p', 'cv-doc-contact', copy.contactLine));
  sheet.appendChild(header);

  const stmtSec = el('section', 'cv-doc-section');
  stmtSec.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.statementHeading));
  stmtSec.appendChild(el('p', 'cv-doc-text', copy.statement));
  sheet.appendChild(stmtSec);

  const skillsSec = el('section', 'cv-doc-section');
  const skillsGrid = el('div', 'cv-doc-skills-grid');

  const colLeft = el('div');
  colLeft.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.transferableHeading));
  const ulTrans = el('ul', 'cv-doc-bullets');
  copy.transferableSkills.forEach((item) => ulTrans.appendChild(el('li', '', item)));
  colLeft.appendChild(ulTrans);

  const colRight = el('div');
  colRight.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.technicalHeading));
  const ulTech = el('ul', 'cv-doc-bullets');
  copy.technicalSkills.forEach((item) => ulTech.appendChild(el('li', '', item)));
  colRight.appendChild(ulTech);

  skillsGrid.appendChild(colLeft);
  skillsGrid.appendChild(colRight);
  skillsSec.appendChild(skillsGrid);
  sheet.appendChild(skillsSec);

  const expSec = el('section', 'cv-doc-section');
  expSec.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.experienceHeading));
  (experienceData.positions || []).forEach((pos) => {
    const entry = el('div', 'cv-doc-entry');
    const top = el('div', 'cv-doc-entry-top');
    top.appendChild(el('span', 'cv-doc-entry-title', pickLocale(pos.role, cvLang)));
    top.appendChild(el('span', 'cv-doc-entry-date', `${pickLocale(pos.period, cvLang)} · ${pos.location}`));
    entry.appendChild(top);
    entry.appendChild(el('p', 'cv-doc-entry-org', pos.organization));

    const bullets = pickLocale(pos.bullets, cvLang);
    if (Array.isArray(bullets)) {
      const ul = el('ul', 'cv-doc-bullets');
      bullets.forEach((b) => ul.appendChild(el('li', '', b)));
      entry.appendChild(ul);
    }
    expSec.appendChild(entry);
  });
  sheet.appendChild(expSec);

  const certSec = el('section', 'cv-doc-section');
  certSec.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.certificationsHeading));
  const publishedCerts = (certificationsData.certificates || []).filter((item) => item.published === true);
  const certItems = [
    ...publishedCerts.filter((c) => c.status === 'in-progress'),
    ...publishedCerts.filter((c) => c.status === 'completed'),
  ];
  certItems.forEach((cert) => {
    const entry = el('div', 'cv-doc-entry');
    const top = el('div', 'cv-doc-entry-top');
    top.appendChild(el('span', 'cv-doc-entry-title', pickLocale(cert.title, cvLang)));
    const statusText =
      cert.status === 'in-progress'
        ? cvLang === 'fr'
          ? 'En cours'
          : 'In progress'
        : cert.issueDate || '';
    if (statusText) {
      top.appendChild(el('span', 'cv-doc-entry-date', String(statusText)));
    }
    entry.appendChild(top);
    const orgLine = [cert.issuer, cert.platform].filter(Boolean).join(' · ');
    if (orgLine) {
      entry.appendChild(el('p', 'cv-doc-entry-org', orgLine));
    }
    if (cert.currentCourse) {
      entry.appendChild(el('p', 'cv-doc-text', pickLocale(cert.currentCourse, cvLang)));
    }
    certSec.appendChild(entry);
  });
  sheet.appendChild(certSec);

  const langSec = el('section', 'cv-doc-section');
  langSec.appendChild(el(sectionHeadingTag, 'cv-doc-heading', copy.languagesHeading));
  const langSummary = (experienceData.languageSummary || [])
    .map((l) => `${pickLocale(l.name, cvLang)} — ${pickLocale(l.levelLabel, cvLang)}`)
    .join(' · ');
  langSec.appendChild(el('p', 'cv-doc-text', langSummary));
  sheet.appendChild(langSec);

  const foot = el('p', 'section-footnote', copy.privacyFooter);
  sheet.appendChild(foot);
}

export function bindCvRequestWorkflow(state, ctx, { blockPrintAlways = false, isCvModalActive = null } = {}) {
  const { t } = ctx;
  const toggleBtn = document.getElementById('cv-request-toggle-btn');
  const panel = document.getElementById('cv-request-panel');
  const form = document.getElementById('cv-request-form');
  const copyBtn = document.getElementById('cv-req-copy-btn');
  const feedback = document.getElementById('cv-request-feedback');

  const nameInput = document.getElementById('cv-req-name');
  const orgInput = document.getElementById('cv-req-org');

  if (toggleBtn && panel) {
    toggleBtn.setAttribute('aria-expanded', String(!panel.hidden));
    toggleBtn.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      toggleBtn.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden && nameInput instanceof HTMLElement) {
        nameInput.focus();
      }
    });
  }

  [nameInput, orgInput].forEach((input) => {
    input?.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.setAttribute('aria-invalid', 'false');
      }
    });
  });

  document.querySelectorAll('[data-cv-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cv-lang');
      if (next === 'en' || next === 'fr') {
        state.cvLang = next;
        renderCvContent(state);
      }
    });
  });

  const buildRequestPayload = () => {
    const name = (nameInput instanceof HTMLInputElement ? nameInput.value : '').trim();
    const org = (orgInput instanceof HTMLInputElement ? orgInput.value : '').trim();
    const emailCfg = t('cvModal.requestPanel.email') || {};
    const langLabel =
      state.cvLang === 'fr'
        ? emailCfg.langFr || 'French (FR)'
        : emailCfg.langEn || 'English (EN)';
    const displayName = name || emailCfg.fallbackName || 'Recruiter';
    const subjectTemplate = emailCfg.subjectTemplate || 'CV PDF Access Request ({lang}) — {name}';
    const bodyTemplate =
      emailCfg.bodyTemplate ||
      'Hello Elisângelo,\n\nI would like to request authorized access to your official {lang} CV (PDF).\n\nName: {name}\nOrganization / Role: {org}\n\nThank you.';
    const subject = subjectTemplate.replace('{lang}', langLabel).replace('{name}', displayName);
    const body = bodyTemplate
      .replace('{lang}', langLabel)
      .replace('{name}', name)
      .replace('{org}', org);
    return { name, org, subject, body };
  };

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const { name, org, subject, body } = buildRequestPayload();
      const missingName = !name;
      const missingOrg = !org;

      if (nameInput instanceof HTMLElement) {
        nameInput.setAttribute('aria-invalid', missingName ? 'true' : 'false');
      }
      if (orgInput instanceof HTMLElement) {
        orgInput.setAttribute('aria-invalid', missingOrg ? 'true' : 'false');
      }

      if (missingName || missingOrg) {
        if (feedback) {
          feedback.textContent = t('cvModal.requestPanel.validationError');
          feedback.classList.remove('cv-request-feedback--success');
          feedback.classList.add('cv-request-feedback--error');
          feedback.setAttribute('role', 'alert');
          feedback.hidden = false;
        }
        if (missingName && nameInput instanceof HTMLElement) {
          nameInput.focus();
        } else if (missingOrg && orgInput instanceof HTMLElement) {
          orgInput.focus();
        }
        return;
      }

      const mailtoHref = `mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (feedback) {
        feedback.textContent = t('cvModal.requestPanel.readyFeedback');
        feedback.classList.remove('cv-request-feedback--error');
        feedback.classList.add('cv-request-feedback--success');
        feedback.setAttribute('role', 'status');
        feedback.hidden = false;
      }
      triggerMailto(mailtoHref);
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const { subject, body } = buildRequestPayload();
      const ok = await copyToClipboard(`To: ${SITE_CONFIG.email}\nSubject: ${subject}\n\n${body}`);
      if (ok) showToast(t('cvModal.requestPanel.copiedToast'));
    });
  }

  // Scoped print shortcut deterrent active only on the CV page or while the CV modal is open.
  // Actual privacy is enforced at source: sensitive PII (phone, DOB, street address)
  // and private PDF binaries are strictly excluded from public assets and production builds.
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
      const shouldBlock = blockPrintAlways || (typeof isCvModalActive === 'function' && isCvModalActive());
      if (shouldBlock) {
        event.preventDefault();
        showToast(t('cvModal.printBlockedToast'));
      }
    }
  });
}
