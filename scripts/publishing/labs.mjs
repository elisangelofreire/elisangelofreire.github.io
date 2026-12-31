/**
 * Cybersecurity laboratory discovery (JSON + optional Markdown write-ups) and static HTML generation.
 */

import { CONTENT_VISIBILITY, SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';
import {
  I18N_DICTS,
  escapeHtml,
  getByPath,
  pickLocale,
  getStatusBadgeClass,
  sanitizeLinkUrl,
  sanitizeImageUrl,
  formatImageDimensionAttrs,
  normalizeDateString,
  normalizeStringArray,
  normalizeReferences,
  collectMarkdownFiles,
  parseSafeFrontmatter,
  renderCodeBlockHtml,
  renderSafeMarkdown,
  renderTocHtml,
  renderPrevNextHtml,
  renderStandaloneShellHtml,
} from '../lib/content-engine.mjs';
import { resolveSocialImage, buildLabJsonLd } from '../lib/seo-engine.mjs';
import { DETAIL_UI_COPY } from './ui-copy.mjs';
import {
  LABS_CONTENT_DIR,
  labsData,
  ALLOWED_LAB_CATEGORIES,
  resolveSkillLabel,
  normalizeSlug,
  normalizeScreenshots,
  normalizeCommands,
  normalizeMitreReferences,
  normalizeStringOrList,
  isPublicPublishedMarkdown,
} from './utils.mjs';
import {
  renderTextOrListContent,
  createSectionCollector,
  renderRelatedProjectsBlock,
  renderRelatedArticlesBlock,
  renderReferencesBlock,
  renderSiblingLangsBlock,
  renderTranslationNoticesBlock,
} from './templates.mjs';

/**
 * Parse and validate an optional cybersecurity laboratory Markdown write-up.
 * Returns `null` for drafts, non-public items, or sensitive entries.
 * @param {string} filePath
 */
export function parseLabMarkdownFile(filePath) {
  const { relPath, data: fm, content } = parseSafeFrontmatter(filePath);
  if (!isPublicPublishedMarkdown(fm)) return null;

  const language = String(fm.language || fm.sourceLang || '').trim().toLowerCase();
  if (!SUPPORTED_CONTENT_LANGS.includes(language)) {
    throw new Error(`Invalid "language" ("${language}") in ${relPath}. Allowed: ${SUPPORTED_CONTENT_LANGS.join(', ')}.`);
  }

  const labId = String(fm.labId || '').trim();
  const slug = normalizeSlug(fm.slug || labId, relPath);
  const title = String(fm.title || '').trim();
  const description = String(fm.description || fm.summary || '').trim();

  const category = String(fm.category || '').trim().toLowerCase();
  if (category && !ALLOWED_LAB_CATEGORIES.has(category)) {
    throw new Error(`Invalid lab category "${category}" in ${relPath}. Allowed: ${Array.from(ALLOWED_LAB_CATEGORIES).join(', ')}.`);
  }
  const additionalCategories = normalizeStringArray(fm.additionalCategories);
  for (const cat of additionalCategories) {
    if (!ALLOWED_LAB_CATEGORIES.has(cat)) {
      throw new Error(`Invalid lab additionalCategory "${cat}" in ${relPath}.`);
    }
  }

  const rawGithub = String(fm.githubUrl || '').trim();
  const githubUrl = rawGithub ? sanitizeLinkUrl(rawGithub) : '';
  if (rawGithub && !githubUrl) {
    throw new Error(`Unsafe "githubUrl" ("${rawGithub}") in ${relPath}.`);
  }

  const rawCover = String(fm.coverImage || '').trim();
  const coverImage = rawCover ? sanitizeImageUrl(rawCover, '../../../') : '';
  if (rawCover && !coverImage) {
    throw new Error(`Unsafe "coverImage" ("${rawCover}") in ${relPath}.`);
  }

  const date = fm.date ? normalizeDateString(fm.date, 'date', relPath, { allowYearMonth: true }) : '';
  const updated = fm.updated ? normalizeDateString(fm.updated, 'updated', relPath, { allowYearMonth: true }) : date;

  return {
    sourceFile: relPath,
    contentId: String(fm.contentId || labId || slug).trim().toLowerCase(),
    coverImage,
    coverImageRaw: rawCover,
    labId,
    slug,
    language,
    sourceLang: String(fm.sourceLang || '').trim().toLowerCase(),
    translationState: String(fm.translationState || '').trim().toLowerCase(),
    translationReviewed: fm.translationReviewed === true,
    title,
    description,
    category,
    additionalCategories,
    labStatus: String(fm.labStatus || '').trim().toLowerCase(),
    difficulty: String(fm.difficulty || '').trim(),
    estimatedDuration: String(fm.estimatedDuration || fm.duration || '').trim(),
    date,
    updated,
    environment: String(fm.environment || '').trim(),
    architecture: normalizeStringOrList(fm.architecture),
    tools: normalizeStringArray(fm.tools || fm.technologies),
    objectives: normalizeStringOrList(fm.objectives || fm.learningObjectives),
    configurationAndMethodology: normalizeStringOrList(fm.configurationAndMethodology || fm.implementation),
    commands: normalizeCommands(fm.commands),
    observationsAndFindings: normalizeStringOrList(fm.observationsAndFindings || fm.results),
    securityRecommendations: normalizeStringOrList(fm.securityRecommendations),
    evidence: normalizeStringOrList(fm.evidence),
    screenshots: normalizeScreenshots(fm.screenshots, relPath),
    lessonsLearned: normalizeStringOrList(fm.lessonsLearned),
    mitreAttack: normalizeMitreReferences(fm.mitreAttack, relPath),
    relatedSkills: normalizeStringArray(fm.relatedSkills),
    relatedProjects: normalizeStringArray(fm.relatedProjects),
    relatedArticles: normalizeStringArray(fm.relatedArticles),
    references: normalizeReferences(fm.references || fm.documentation, relPath),
    githubUrl,
    markdownBody: content.trim(),
  };
}

/**
 * Merge published JSON labs with optional Markdown write-ups plus standalone Markdown labs.
 */
export function collectPublishedLabs() {
  const mdFiles = collectMarkdownFiles(LABS_CONTENT_DIR);
  /** @type {Map<string, any>} */
  const mdByKey = new Map();
  /** @type {Map<string, string>} */
  const seenMdKeys = new Map();
  const mdList = [];

  for (const filePath of mdFiles) {
    const parsed = parseLabMarkdownFile(filePath);
    if (!parsed) continue;
    const key = `${parsed.language}/labs/${parsed.slug}`;
    if (seenMdKeys.has(key)) {
      throw new Error(`Duplicate lab write-up output path "${key}" found in "${parsed.sourceFile}" and "${seenMdKeys.get(key)}".`);
    }
    seenMdKeys.set(key, parsed.sourceFile);
    mdByKey.set(key, parsed);
    mdList.push(parsed);
  }

  const pages = [];
  /** @type {Set<string>} */
  const consumedMdKeys = new Set();

  // A. Public labs from src/data/labs.json
  const jsonLabs = (labsData.labs || []).filter(
    (/** @type {Record<string, any>} */ l) =>
      l.published === true && String(l.visibility || CONTENT_VISIBILITY.PUBLIC).toLowerCase() === CONTENT_VISIBILITY.PUBLIC
  );

  for (const lab of jsonLabs) {
    const slug = normalizeSlug(lab.slug || lab.id, 'src/data/labs.json');

    for (const lang of SUPPORTED_CONTENT_LANGS) {
      const mdMatch =
        mdByKey.get(`${lang}/labs/${slug}`) ||
        mdList.find((m) => m.language === lang && m.labId && m.labId.toLowerCase() === String(lab.id).toLowerCase()) ||
        null;

      if (mdMatch) {
        consumedMdKeys.add(`${mdMatch.language}/labs/${mdMatch.slug}`);
      }

      const title = (mdMatch && mdMatch.title) || pickLocale(lab.title, lang);
      const implementationText = pickLocale(lab.implementation, lang);
      const description =
        (mdMatch && mdMatch.description) ||
        (typeof implementationText === 'string' ? implementationText : '') ||
        title;

      const rawGithub = (mdMatch && mdMatch.githubUrl) || lab.githubUrl || '';
      const githubUrl = rawGithub ? sanitizeLinkUrl(rawGithub) : '';

      pages.push({
        id: lab.id,
        contentId: (mdMatch && mdMatch.contentId) || slug,
        slug,
        language: lang,
        sourceLang: (mdMatch && mdMatch.sourceLang) || '',
        translationState: (mdMatch && mdMatch.translationState) || '',
        translationReviewed: Boolean(mdMatch && mdMatch.translationReviewed),
        sourceType: mdMatch ? 'json+markdown' : 'json',
        sourceFile: mdMatch ? mdMatch.sourceFile : 'src/data/labs.json',
        urlPath: `${lang}/labs/${slug}/`,
        title,
        description,
        category: (mdMatch && mdMatch.category) || lab.category || 'soc-operations',
        additionalCategories: Array.from(
          new Set([...(lab.additionalCategories || []), ...((mdMatch && mdMatch.additionalCategories) || [])])
        ),
        status: (mdMatch && mdMatch.labStatus) || lab.status || 'in-progress',
        difficulty: (mdMatch && mdMatch.difficulty) || pickLocale(lab.difficulty, lang),
        estimatedDuration: (mdMatch && mdMatch.estimatedDuration) || pickLocale(lab.estimatedDuration, lang),
        date: (mdMatch && mdMatch.date) || lab.date || '',
        updated: (mdMatch && mdMatch.updated) || lab.updated || '',
        environment: (mdMatch && mdMatch.environment) || lab.environment || '',
        architecture: (mdMatch && mdMatch.architecture) || pickLocale(lab.architecture, lang),
        tools: Array.from(new Set([...(lab.tools || []), ...((mdMatch && mdMatch.tools) || [])])),
        objectives: (mdMatch && mdMatch.objectives) || pickLocale(lab.learningObjectives, lang),
        configurationAndMethodology: (mdMatch && mdMatch.configurationAndMethodology) || implementationText,
        commands: [...(mdMatch ? mdMatch.commands : [])],
        observationsAndFindings: (mdMatch && mdMatch.observationsAndFindings) || pickLocale(lab.results, lang),
        securityRecommendations: (mdMatch && mdMatch.securityRecommendations) || pickLocale(lab.securityRecommendations, lang),
        evidence: (mdMatch && mdMatch.evidence) || pickLocale(lab.evidence, lang),
        screenshots: [...(mdMatch ? mdMatch.screenshots : [])],
        lessonsLearned: (mdMatch && mdMatch.lessonsLearned) || pickLocale(lab.lessonsLearned, lang),
        mitreAttack: [...(mdMatch ? mdMatch.mitreAttack : [])],
        relatedSkills: Array.from(new Set([...(lab.relatedSkills || []), ...((mdMatch && mdMatch.relatedSkills) || [])])),
        relatedProjects: Array.from(
          new Set([...normalizeStringArray(lab.relatedProjects), ...((mdMatch && mdMatch.relatedProjects) || [])])
        ),
        relatedArticles: Array.from(
          new Set([...normalizeStringArray(lab.relatedArticles), ...((mdMatch && mdMatch.relatedArticles) || [])])
        ),
        references: [...(mdMatch ? mdMatch.references : [])],
        githubUrl,
        coverImage: (mdMatch && mdMatch.coverImage) || '',
        coverImageRaw: (mdMatch && mdMatch.coverImageRaw) || '',
        markdownBody: mdMatch ? mdMatch.markdownBody : '',
      });
    }
  }

  // B. Standalone published Markdown-only labs
  for (const md of mdList) {
    const key = `${md.language}/labs/${md.slug}`;
    if (consumedMdKeys.has(key)) continue;
    if (!md.title) throw new Error(`Standalone lab Markdown requires "title" in ${md.sourceFile}.`);
    if (!md.description) throw new Error(`Standalone lab Markdown requires "description" in ${md.sourceFile}.`);

    pages.push({
      id: md.labId || md.slug.toUpperCase(),
      contentId: md.contentId || md.slug,
      slug: md.slug,
      language: md.language,
      sourceLang: md.sourceLang || '',
      translationState: md.translationState || '',
      translationReviewed: Boolean(md.translationReviewed),
      sourceType: 'markdown',
      sourceFile: md.sourceFile,
      urlPath: `${md.language}/labs/${md.slug}/`,
      title: md.title,
      description: md.description,
      category: md.category || 'soc-operations',
      additionalCategories: md.additionalCategories,
      status: md.labStatus || 'in-progress',
      difficulty: md.difficulty,
      estimatedDuration: md.estimatedDuration,
      date: md.date,
      updated: md.updated,
      environment: md.environment,
      architecture: md.architecture,
      tools: md.tools,
      objectives: md.objectives,
      configurationAndMethodology: md.configurationAndMethodology,
      commands: md.commands,
      observationsAndFindings: md.observationsAndFindings,
      securityRecommendations: md.securityRecommendations,
      evidence: md.evidence,
      screenshots: md.screenshots,
      lessonsLearned: md.lessonsLearned,
      mitreAttack: md.mitreAttack,
      relatedSkills: md.relatedSkills,
      relatedProjects: md.relatedProjects,
      relatedArticles: md.relatedArticles,
      references: md.references,
      githubUrl: md.githubUrl,
      coverImage: md.coverImage || '',
      coverImageRaw: md.coverImageRaw || '',
      markdownBody: md.markdownBody,
    });
  }

  pages.sort((a, b) => {
    if (a.date !== b.date) return String(b.date || '').localeCompare(String(a.date || ''));
    if (a.slug !== b.slug) return a.slug.localeCompare(b.slug);
    return a.language.localeCompare(b.language);
  });

  return pages;
}

/**
 * Build standalone HTML for a single cybersecurity laboratory page.
 * @param {Record<string, any>} lab
 * @param {string[]} siblingLangs
 * @param {{ prev: { title: string, href: string } | null, next: { title: string, href: string } | null }} pager
 * @param {Record<string, any>} registries
 * @param {string} siteBaseUrl
 * @returns {string}
 */
export function buildLabDetailHtml(lab, siblingLangs, pager, registries, siteBaseUrl) {
  const lang = lab.language;
  const dicts = /** @type {Record<string, any>} */ (I18N_DICTS);
  const copyMap = /** @type {Record<string, any>} */ (DETAIL_UI_COPY);
  const dict = dicts[lang] || dicts.en;
  const ui = copyMap[lang] || copyMap.en;
  const secLabels = ui.labSections;
  const langQuery = lang === 'en' ? '' : `?lang=${lang}`;

  const statusLabel = getByPath(dict, `portfolio.statuses.${lab.status}`) || lab.status;
  const categoryLabel = getByPath(dict, `labs.categories.${lab.category}`) || lab.category;

  /** @type {Array<{ id: string, text: string, level: number }>} */
  const toc = [];
  /** @type {Map<string, number>} */
  const usedHeadingIds = new Map();
  const { sectionsHtml, appendStructuredSection } = createSectionCollector(toc, usedHeadingIds);

  // Optional Lab sections (every empty section is automatically omitted)
  appendStructuredSection(secLabels.objectives, renderTextOrListContent(lab.objectives));

  const envParts = [];
  if (lab.environment) envParts.push(`<p><strong>${escapeHtml(secLabels.environmentLabel)}:</strong> ${escapeHtml(lab.environment)}</p>`);
  if (lab.architecture) envParts.push(renderTextOrListContent(lab.architecture));
  appendStructuredSection(secLabels.environmentAndArchitecture, envParts.join('\n'));

  if (lab.tools.length > 0) {
    appendStructuredSection(
      secLabels.toolsAndTechnologies,
      `<div class="tech-badges">${lab.tools
        .map((/** @type {string} */ tool) => `<span class="tech-badge">${escapeHtml(tool)}</span>`)
        .join('')}</div>`
    );
  }

  appendStructuredSection(secLabels.configurationAndMethodology, renderTextOrListContent(lab.configurationAndMethodology));

  if (lab.commands.length > 0) {
    const cmdHtml = lab.commands
      .map((/** @type {{ note?: string, code: string, language: string, title?: string }} */ cmd) =>
        [
          cmd.note ? `<p>${escapeHtml(cmd.note)}</p>` : '',
          renderCodeBlockHtml(cmd.code, cmd.language, lang, cmd.title),
        ]
          .filter(Boolean)
          .join('\n')
      )
      .join('\n');
    appendStructuredSection(secLabels.commandsAndCode, cmdHtml);
  }

  appendStructuredSection(secLabels.observationsAndFindings, renderTextOrListContent(lab.observationsAndFindings));
  appendStructuredSection(secLabels.securityRecommendations, renderTextOrListContent(lab.securityRecommendations));

  const evidenceParts = [];
  if (lab.evidence) evidenceParts.push(renderTextOrListContent(lab.evidence));
  if (lab.screenshots.length > 0) {
    for (const shot of lab.screenshots) {
      evidenceParts.push(
        [
          '<figure class="article-figure">',
          `  <img src="${escapeHtml(shot.src)}" alt="${escapeHtml(shot.alt)}"${formatImageDimensionAttrs(shot.src)} loading="lazy" decoding="async" class="article-img" />`,
          shot.caption ? `  <figcaption class="article-figcaption">${escapeHtml(shot.caption)}</figcaption>` : '',
          '</figure>',
        ]
          .filter(Boolean)
          .join('\n')
      );
    }
  }
  appendStructuredSection(secLabels.screenshotsAndEvidence, evidenceParts.join('\n'));

  appendStructuredSection(secLabels.lessonsLearned, renderTextOrListContent(lab.lessonsLearned));

  if (lab.mitreAttack.length > 0) {
    const rows = lab.mitreAttack
      .map((/** @type {{ url?: string, id?: string, name?: string, tactic?: string }} */ entry) => {
        const idCell = entry.url
          ? `<a href="${escapeHtml(entry.url)}" target="_blank" rel="noopener noreferrer" class="mono">${escapeHtml(entry.id || 'ATT&CK')} ↗</a>`
          : `<span class="mono">${escapeHtml(entry.id || '—')}</span>`;
        return `<tr><td>${idCell}</td><td>${escapeHtml(entry.name || '—')}</td><td>${escapeHtml(entry.tactic || '—')}</td></tr>`;
      })
      .join('\n');
    appendStructuredSection(
      secLabels.mitreAttack,
      [
        `<div class="article-table-wrap" tabindex="0" role="region" aria-label="${escapeHtml(secLabels.mitreAttack)}">`,
        '  <table class="article-table">',
        `    <thead><tr><th scope="col">${escapeHtml(secLabels.mitreIdCol)}</th><th scope="col">${escapeHtml(secLabels.mitreNameCol)}</th><th scope="col">${escapeHtml(secLabels.mitreTacticCol)}</th></tr></thead>`,
        `    <tbody>${rows}</tbody>`,
        '  </table>',
        '</div>',
      ].join('\n')
    );
  }

  if (lab.relatedSkills.length > 0) {
    const resolvedSkillNames = lab.relatedSkills.map((/** @type {string} */ id) => resolveSkillLabel(id, lang));
    appendStructuredSection(
      secLabels.relatedSkills,
      `<div class="tech-badges">${resolvedSkillNames
        .map((/** @type {string} */ name) => `<span class="tech-badge">${escapeHtml(name)}</span>`)
        .join('')}</div>`
    );
  }

  // Optional detailed Markdown body appended with unified ToC
  if (lab.markdownBody) {
    const { html: mdHtml } = renderSafeMarkdown(lab.markdownBody, lang, { toc, usedHeadingIds });
    if (mdHtml.trim()) {
      sectionsHtml.push(`<div class="detail-markdown-body">\n${mdHtml}\n</div>`);
    }
  }

  const tocMarkup = renderTocHtml(toc, ui.tocHeading);

  /** @type {Array<{ dt: string, dd: string }>} */
  const metaCells = [];
  if (lab.difficulty) metaCells.push({ dt: secLabels.difficultyLabel, dd: lab.difficulty });
  metaCells.push({ dt: secLabels.statusLabel, dd: statusLabel });
  if (lab.date) metaCells.push({ dt: secLabels.periodLabel, dd: lab.date });
  if (lab.estimatedDuration) metaCells.push({ dt: secLabels.durationLabel, dd: lab.estimatedDuration });

  const metaGridHtml =
    metaCells.length > 0
      ? [
          '<dl class="lab-meta-grid detail-meta-grid">',
          ...metaCells.map(
            (cell) =>
              `  <div class="lab-meta-cell"><dt>${escapeHtml(cell.dt)}</dt><dd>${escapeHtml(cell.dd)}</dd></div>`
          ),
          '</dl>',
        ].join('\n')
      : '';

  const mainContentHtml = `        <article class="section directory-section article-page">
          <div class="container article-container">
            <nav class="page-breadcrumb" data-i18n-aria="pages.breadcrumbsLabel" aria-label="Breadcrumb navigation">
              <a href="../../../${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.backToHome)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <a href="../../../labs/${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.labsBreadcrumb)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <span class="breadcrumb-current" aria-current="page">${escapeHtml(lab.id)}</span>
            </nav>

            <header class="article-header">
              <div class="detail-kicker-row">
                <p class="section-kicker">${escapeHtml(lab.id)} · ${escapeHtml(categoryLabel)}</p>
                <span class="${escapeHtml(getStatusBadgeClass(lab.status))}">${escapeHtml(statusLabel)}</span>
              </div>
              <h1 class="article-page-title">${escapeHtml(lab.title)}</h1>
              ${lab.description && lab.description !== lab.title ? `<p class="article-page-lead">${escapeHtml(lab.description)}</p>` : ''}

              ${metaGridHtml}
              ${renderSiblingLangsBlock('labs', lab.slug, lang, siblingLangs, ui)}

              <div class="article-toolbar">
                ${lab.githubUrl ? `<a href="${escapeHtml(lab.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">${escapeHtml(ui.viewOnGithub)}</a>` : ''}
                <button type="button" class="btn btn-secondary btn-sm share-trigger-btn">${escapeHtml(ui.shareLab)}</button>
                <button type="button" id="article-copy-url-btn" class="btn btn-ghost btn-sm">${escapeHtml(ui.copyLink)}</button>
              </div>
            </header>

            ${renderTranslationNoticesBlock(lab, lang, dict)}
            ${tocMarkup}

            <div class="article-prose">
${sectionsHtml.join('\n\n')}
            </div>

            ${renderRelatedProjectsBlock(lab.relatedProjects, lang, registries, ui)}
            ${renderRelatedArticlesBlock(lab.relatedArticles, lang, registries, ui)}
            ${renderReferencesBlock(lab.references, ui)}

            ${renderPrevNextHtml({
              prevItem: pager.prev,
              nextItem: pager.next,
              prevLabel: ui.previousLabel,
              nextLabel: ui.nextLabel,
              allHref: `../../../labs/${langQuery}`,
              allLabel: ui.allLabsCta,
            })}
          </div>
        </article>`;

  const socialImage = resolveSocialImage(lab.coverImageRaw, siteBaseUrl, `${lab.id}: ${lab.title}`);
  const jsonLd = buildLabJsonLd(lab, siteBaseUrl, socialImage.url, ui);

  return renderStandaloneShellHtml({
    lang,
    contentType: 'labs',
    slug: lab.slug,
    contentId: lab.contentId,
    translationState: lab.translationState,
    sourceLang: lab.sourceLang,
    availableLangs: siblingLangs,
    pageTitle: `${lab.id}: ${lab.title}`,
    metaDescription: lab.description,
    ogType: 'article',
    activeNav: 'labs',
    mainContentHtml,
    shareTitle: `${lab.id}: ${lab.title}`,
    baseUrl: siteBaseUrl,
    socialImage,
    jsonLd,
    includeRss: false,
  });
}
