/**
 * Project case-study discovery (JSON + optional Markdown write-ups) and static HTML generation.
 */

import { buildGitHubRepoUrl } from '../../src/config/site.config.js';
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
  renderSafeMarkdown,
  renderTocHtml,
  renderPrevNextHtml,
  renderStandaloneShellHtml,
} from '../lib/content-engine.mjs';
import { resolveSocialImage, buildProjectJsonLd } from '../lib/seo-engine.mjs';
import { DETAIL_UI_COPY } from './ui-copy.mjs';
import {
  PROJECTS_CONTENT_DIR,
  projectsData,
  ALLOWED_PROJECT_CATEGORIES,
  resolveSkillLabel,
  findVerifiedSkillsForEvidenceId,
  normalizeSlug,
  normalizeStringOrList,
  isPublicPublishedMarkdown,
} from './utils.mjs';
import {
  renderTextOrListContent,
  createSectionCollector,
  renderRelatedLabsBlock,
  renderRelatedArticlesBlock,
  renderReferencesBlock,
  renderSiblingLangsBlock,
  renderTranslationNoticesBlock,
} from './templates.mjs';

/**
 * Parse and validate an optional project Markdown write-up.
 * Returns `null` for drafts, non-public items, or sensitive entries.
 * @param {string} filePath
 */
export function parseProjectMarkdownFile(filePath) {
  const { relPath, data: fm, content } = parseSafeFrontmatter(filePath);
  if (!isPublicPublishedMarkdown(fm)) return null;

  const language = String(fm.language || fm.sourceLang || '').trim().toLowerCase();
  if (!SUPPORTED_CONTENT_LANGS.includes(language)) {
    throw new Error(`Invalid "language" ("${language}") in ${relPath}. Allowed: ${SUPPORTED_CONTENT_LANGS.join(', ')}.`);
  }

  const projectId = String(fm.projectId || '').trim();
  const slug = normalizeSlug(fm.slug || projectId, relPath);
  const title = String(fm.title || '').trim();
  const description = String(fm.description || fm.summary || '').trim();

  const rawCover = String(fm.coverImage || '').trim();
  const coverImage = rawCover ? sanitizeImageUrl(rawCover, '../../../') : '';
  if (rawCover && !coverImage) {
    throw new Error(`Unsafe "coverImage" ("${rawCover}") in ${relPath}.`);
  }

  const rawGithub = String(fm.githubUrl || '').trim();
  const githubUrl = rawGithub ? sanitizeLinkUrl(rawGithub) : '';
  if (rawGithub && !githubUrl) {
    throw new Error(`Unsafe "githubUrl" ("${rawGithub}") in ${relPath}.`);
  }

  const rawDemo = String(fm.liveDemoUrl || '').trim();
  const liveDemoUrl = rawDemo ? sanitizeLinkUrl(rawDemo) : '';
  if (rawDemo && !liveDemoUrl) {
    throw new Error(`Unsafe "liveDemoUrl" ("${rawDemo}") in ${relPath}.`);
  }

  const categories = normalizeStringArray(fm.categories || (fm.category ? [fm.category] : []));
  for (const cat of categories) {
    if (!ALLOWED_PROJECT_CATEGORIES.has(cat)) {
      throw new Error(`Invalid project category "${cat}" in ${relPath}. Allowed: ${Array.from(ALLOWED_PROJECT_CATEGORIES).join(', ')}.`);
    }
  }

  const date = fm.date ? normalizeDateString(fm.date, 'date', relPath, { allowYearMonth: true }) : '';
  const updated = fm.updated ? normalizeDateString(fm.updated, 'updated', relPath, { allowYearMonth: true }) : date;

  return {
    sourceFile: relPath,
    contentId: String(fm.contentId || projectId || slug).trim().toLowerCase(),
    projectId,
    slug,
    language,
    sourceLang: String(fm.sourceLang || '').trim().toLowerCase(),
    translationState: String(fm.translationState || '').trim().toLowerCase(),
    translationReviewed: fm.translationReviewed === true,
    title,
    description,
    projectStatus: String(fm.projectStatus || '').trim().toLowerCase(),
    type: String(fm.type || '').trim().toLowerCase(),
    repository: String(fm.repository || '').trim(),
    githubUrl,
    liveDemoUrl,
    attribution: String(fm.attribution || '').trim(),
    date,
    updated,
    year: fm.year ? Number(fm.year) : undefined,
    featured: fm.featured === true,
    categories,
    technologies: normalizeStringArray(fm.technologies || fm.tools),
    coverImage,
    coverImageRaw: rawCover,
    executiveSummary: normalizeStringOrList(fm.executiveSummary),
    problemStatement: normalizeStringOrList(fm.problemStatement),
    objectives: normalizeStringOrList(fm.objectives),
    architecture: normalizeStringOrList(fm.architecture),
    implementation: normalizeStringOrList(fm.implementation),
    securityConsiderations: normalizeStringOrList(fm.securityConsiderations),
    challengesAndSolutions: normalizeStringOrList(fm.challengesAndSolutions || fm.challenges),
    resultsAndEvidence: normalizeStringOrList(fm.resultsAndEvidence),
    testing: normalizeStringOrList(fm.testing),
    lessonsLearned: normalizeStringOrList(fm.lessonsLearned),
    futureImprovements: normalizeStringOrList(fm.futureImprovements),
    verificationNote: String(fm.verificationNote || '').trim(),
    skillsDemonstrated: normalizeStringArray(fm.skillsDemonstrated || fm.relatedSkills),
    relatedArticles: normalizeStringArray(fm.relatedArticles),
    relatedLabs: normalizeStringArray(fm.relatedLabs),
    references: normalizeReferences(fm.references, relPath),
    markdownBody: content.trim(),
  };
}

/**
 * Merge published JSON projects with optional Markdown write-ups plus standalone Markdown case studies.
 */
export function collectPublishedProjects() {
  const mdFiles = collectMarkdownFiles(PROJECTS_CONTENT_DIR);
  /** @type {Map<string, any>} */
  const mdByKey = new Map();
  /** @type {Map<string, string>} */
  const seenMdKeys = new Map();
  const mdList = [];

  for (const filePath of mdFiles) {
    const parsed = parseProjectMarkdownFile(filePath);
    if (!parsed) continue;
    const key = `${parsed.language}/projects/${parsed.slug}`;
    if (seenMdKeys.has(key)) {
      throw new Error(`Duplicate project write-up output path "${key}" found in "${parsed.sourceFile}" and "${seenMdKeys.get(key)}".`);
    }
    seenMdKeys.set(key, parsed.sourceFile);
    mdByKey.set(key, parsed);
    mdList.push(parsed);
  }

  const pages = [];
  /** @type {Set<string>} */
  const consumedMdKeys = new Set();

  // A. Public projects from src/data/projects.json (strictly excludes plannedRoadmap & unpublished)
  const jsonProjects = (projectsData.projects || []).filter(
    (/** @type {Record<string, any>} */ p) =>
      p.published === true && String(p.visibility || CONTENT_VISIBILITY.PUBLIC).toLowerCase() === CONTENT_VISIBILITY.PUBLIC
  );

  for (const proj of jsonProjects) {
    const slug = normalizeSlug(proj.slug || proj.id, 'src/data/projects.json');
    const cs = proj.caseStudy || {};
    const inferredSkills = findVerifiedSkillsForEvidenceId(proj.id);

    for (const lang of SUPPORTED_CONTENT_LANGS) {
      const mdMatch =
        mdByKey.get(`${lang}/projects/${slug}`) ||
        mdList.find((m) => m.language === lang && m.projectId && m.projectId === proj.id) ||
        null;

      if (mdMatch) {
        consumedMdKeys.add(`${mdMatch.language}/projects/${mdMatch.slug}`);
      }

      const title = (mdMatch && mdMatch.title) || pickLocale(proj.displayName, lang);
      const description = (mdMatch && mdMatch.description) || pickLocale(proj.shortDescription, lang);
      const repoName = (mdMatch && mdMatch.repository) || proj.repository || '';
      const repoUrl = (mdMatch && mdMatch.githubUrl) || (repoName ? buildGitHubRepoUrl(repoName) : '');
      const rawDemoUrl = (mdMatch && mdMatch.liveDemoUrl) || proj.liveDemoUrl || '';
      const liveDemoUrl = rawDemoUrl ? sanitizeLinkUrl(rawDemoUrl) : '';

      pages.push({
        id: proj.id,
        contentId: (mdMatch && mdMatch.contentId) || slug,
        slug,
        language: lang,
        sourceLang: (mdMatch && mdMatch.sourceLang) || '',
        translationState: (mdMatch && mdMatch.translationState) || '',
        translationReviewed: Boolean(mdMatch && mdMatch.translationReviewed),
        sourceType: mdMatch ? 'json+markdown' : 'json',
        sourceFile: mdMatch ? mdMatch.sourceFile : 'src/data/projects.json',
        urlPath: `${lang}/projects/${slug}/`,
        title,
        description,
        status: (mdMatch && mdMatch.projectStatus) || proj.status || 'unverified',
        type: (mdMatch && mdMatch.type) || proj.type || 'personal',
        featured: proj.featured === true || Boolean(mdMatch && mdMatch.featured),
        updatedAt: (mdMatch && mdMatch.updated) || proj.updatedAt || String(proj.year || ''),
        year: (mdMatch && mdMatch.year) || proj.year || null,
        attribution: (mdMatch && mdMatch.attribution) || pickLocale(proj.attribution, lang),
        categories: (mdMatch && mdMatch.categories.length > 0 ? mdMatch.categories : proj.categories) || [],
        technologies: Array.from(new Set([...(proj.technologies || []), ...((mdMatch && mdMatch.technologies) || [])])),
        repository: repoName,
        githubUrl: repoUrl,
        liveDemoUrl,
        coverImage: (mdMatch && mdMatch.coverImage) || '',
        coverImageRaw: (mdMatch && mdMatch.coverImageRaw) || '',
        executiveSummary: (mdMatch && mdMatch.executiveSummary) || pickLocale(cs.overview, lang) || description,
        problemStatement: (mdMatch && mdMatch.problemStatement) || pickLocale(cs.problemStatement, lang),
        objectives: (mdMatch && mdMatch.objectives) || pickLocale(cs.learningObjectives, lang),
        architecture: (mdMatch && mdMatch.architecture) || pickLocale(cs.architecture, lang),
        implementation: (mdMatch && mdMatch.implementation) || pickLocale(cs.implementation, lang),
        securityConsiderations: (mdMatch && mdMatch.securityConsiderations) || pickLocale(cs.securityConsiderations, lang),
        challengesAndSolutions: (mdMatch && mdMatch.challengesAndSolutions) || pickLocale(cs.challenges, lang),
        resultsAndEvidence: (mdMatch && mdMatch.resultsAndEvidence) || pickLocale(cs.resultsAndEvidence, lang),
        testing: (mdMatch && mdMatch.testing) || pickLocale(cs.testing, lang),
        lessonsLearned: (mdMatch && mdMatch.lessonsLearned) || pickLocale(cs.lessonsLearned, lang),
        futureImprovements: (mdMatch && mdMatch.futureImprovements) || pickLocale(cs.futureImprovements, lang),
        verificationNote: (mdMatch && mdMatch.verificationNote) || pickLocale(cs.verificationNote, lang),
        skillsDemonstrated: Array.from(
          new Set([
            ...((mdMatch && mdMatch.skillsDemonstrated) || []),
            ...normalizeStringArray(proj.skillsDemonstrated),
            ...inferredSkills,
          ])
        ),
        relatedArticles: Array.from(
          new Set([...normalizeStringArray(proj.relatedArticles), ...((mdMatch && mdMatch.relatedArticles) || [])])
        ),
        relatedLabs: Array.from(
          new Set([...normalizeStringArray(proj.relatedLabs), ...((mdMatch && mdMatch.relatedLabs) || [])])
        ),
        references: [...(mdMatch ? mdMatch.references : [])],
        markdownBody: mdMatch ? mdMatch.markdownBody : '',
      });
    }
  }

  // B. Standalone published Markdown-only projects (not linked to an existing JSON project)
  for (const md of mdList) {
    const key = `${md.language}/projects/${md.slug}`;
    if (consumedMdKeys.has(key)) continue;
    if (!md.title) throw new Error(`Standalone project Markdown requires "title" in ${md.sourceFile}.`);
    if (!md.description) throw new Error(`Standalone project Markdown requires "description" in ${md.sourceFile}.`);

    const repoUrl = md.githubUrl || (md.repository ? buildGitHubRepoUrl(md.repository) : '');
    pages.push({
      id: md.projectId || md.slug,
      contentId: md.contentId || md.slug,
      slug: md.slug,
      language: md.language,
      sourceLang: md.sourceLang || '',
      translationState: md.translationState || '',
      translationReviewed: Boolean(md.translationReviewed),
      sourceType: 'markdown',
      sourceFile: md.sourceFile,
      urlPath: `${md.language}/projects/${md.slug}/`,
      title: md.title,
      description: md.description,
      status: md.projectStatus || 'completed',
      type: md.type || 'case-study',
      featured: md.featured,
      updatedAt: md.updated || md.date || '',
      year: md.year || (md.date ? Number(md.date.slice(0, 4)) : null),
      attribution: md.attribution,
      categories: md.categories,
      technologies: md.technologies,
      repository: md.repository,
      githubUrl: repoUrl,
      liveDemoUrl: md.liveDemoUrl,
      coverImage: md.coverImage,
      coverImageRaw: md.coverImageRaw || '',
      executiveSummary: md.executiveSummary || md.description,
      problemStatement: md.problemStatement,
      objectives: md.objectives,
      architecture: md.architecture,
      implementation: md.implementation,
      securityConsiderations: md.securityConsiderations,
      challengesAndSolutions: md.challengesAndSolutions,
      resultsAndEvidence: md.resultsAndEvidence,
      testing: md.testing,
      lessonsLearned: md.lessonsLearned,
      futureImprovements: md.futureImprovements,
      verificationNote: md.verificationNote,
      skillsDemonstrated: md.skillsDemonstrated,
      relatedArticles: md.relatedArticles,
      relatedLabs: md.relatedLabs,
      references: md.references,
      markdownBody: md.markdownBody,
    });
  }

  // Deterministic ordering matching portfolio default (featured first, newest updatedAt, then slug)
  pages.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.updatedAt !== b.updatedAt) return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    if (a.slug !== b.slug) return a.slug.localeCompare(b.slug);
    return a.language.localeCompare(b.language);
  });

  return pages;
}

/**
 * Build standalone HTML for a single project case study page.
 * @param {Record<string, any>} project
 * @param {string[]} siblingLangs
 * @param {{ prev: { title: string, href: string } | null, next: { title: string, href: string } | null }} pager
 * @param {Record<string, any>} registries
 * @param {string} siteBaseUrl
 * @returns {string}
 */
export function buildProjectCaseStudyHtml(project, siblingLangs, pager, registries, siteBaseUrl) {
  const lang = project.language;
  const dicts = /** @type {Record<string, any>} */ (I18N_DICTS);
  const copyMap = /** @type {Record<string, any>} */ (DETAIL_UI_COPY);
  const dict = dicts[lang] || dicts.en;
  const ui = copyMap[lang] || copyMap.en;
  const secLabels = ui.projectSections;
  const langQuery = lang === 'en' ? '' : `?lang=${lang}`;

  const statusLabel = getByPath(dict, `portfolio.statuses.${project.status}`) || project.status;
  const typeLabel = getByPath(dict, `portfolio.types.${project.type}`) || project.type;

  /** @type {Array<{ id: string, text: string, level: number }>} */
  const toc = [];
  /** @type {Map<string, number>} */
  const usedHeadingIds = new Map();
  const { sectionsHtml, appendStructuredSection } = createSectionCollector(toc, usedHeadingIds);

  // Optional structured case-study sections (empty sections automatically omitted)
  appendStructuredSection(secLabels.executiveSummary, renderTextOrListContent(project.executiveSummary));
  appendStructuredSection(secLabels.problemStatement, renderTextOrListContent(project.problemStatement));
  appendStructuredSection(secLabels.objectives, renderTextOrListContent(project.objectives));

  if (project.technologies.length > 0) {
    appendStructuredSection(
      secLabels.technologies,
      `<div class="tech-badges">${project.technologies
        .map((/** @type {string} */ t) => `<span class="tech-badge">${escapeHtml(t)}</span>`)
        .join('')}</div>`
    );
  }

  appendStructuredSection(secLabels.architecture, renderTextOrListContent(project.architecture));
  appendStructuredSection(secLabels.implementation, renderTextOrListContent(project.implementation));
  appendStructuredSection(secLabels.securityConsiderations, renderTextOrListContent(project.securityConsiderations));
  appendStructuredSection(secLabels.challengesAndSolutions, renderTextOrListContent(project.challengesAndSolutions));
  appendStructuredSection(secLabels.testing, renderTextOrListContent(project.testing));
  appendStructuredSection(secLabels.resultsAndEvidence, renderTextOrListContent(project.resultsAndEvidence));
  appendStructuredSection(secLabels.lessonsLearned, renderTextOrListContent(project.lessonsLearned));
  appendStructuredSection(secLabels.futureImprovements, renderTextOrListContent(project.futureImprovements));

  if (project.skillsDemonstrated.length > 0) {
    const resolvedSkillNames = project.skillsDemonstrated.map((/** @type {string} */ id) => resolveSkillLabel(id, lang));
    appendStructuredSection(
      secLabels.skillsDemonstrated,
      `<div class="tech-badges">${resolvedSkillNames
        .map((/** @type {string} */ name) => `<span class="tech-badge">${escapeHtml(name)}</span>`)
        .join('')}</div>`
    );
  }

  // Optional detailed Markdown body appended with unified ToC
  if (project.markdownBody) {
    const { html: mdHtml } = renderSafeMarkdown(project.markdownBody, lang, { toc, usedHeadingIds });
    if (mdHtml.trim()) {
      sectionsHtml.push(`<div class="detail-markdown-body">\n${mdHtml}\n</div>`);
    }
  }

  if (project.githubUrl || project.liveDemoUrl) {
    const linkItems = [];
    if (project.githubUrl) {
      linkItems.push(
        `<p><a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" class="contact-link mono">${escapeHtml(project.githubUrl)} ↗</a></p>`
      );
    }
    if (project.liveDemoUrl) {
      linkItems.push(
        `<p><a href="${escapeHtml(project.liveDemoUrl)}" target="_blank" rel="noopener noreferrer" class="contact-link">${escapeHtml(ui.viewLiveDemo)}</a></p>`
      );
    }
    appendStructuredSection(secLabels.repository, linkItems.join('\n'));
  }

  const verificationBox = project.verificationNote
    ? `<aside class="case-verify-box detail-verify-box"><strong>${escapeHtml(secLabels.verificationNote)}:</strong> ${escapeHtml(project.verificationNote)}</aside>`
    : '';

  const coverMarkup = project.coverImage
    ? `<figure class="article-cover"><img src="${escapeHtml(project.coverImage)}" alt="${escapeHtml(project.title)}"${formatImageDimensionAttrs(project.coverImage)} loading="eager" decoding="async" fetchpriority="high" /></figure>`
    : '';

  const tocMarkup = renderTocHtml(toc, ui.tocHeading);

  const metaParts = [
    project.repository ? `<span class="mono">${escapeHtml(project.repository)}</span>` : '',
    `<span>${escapeHtml(typeLabel)}</span>`,
    project.updatedAt ? `<span>${escapeHtml(ui.updatedLabel)}: <time>${escapeHtml(project.updatedAt)}</time></span>` : '',
  ].filter(Boolean);

  const mainContentHtml = `        <article class="section directory-section article-page">
          <div class="container article-container">
            <nav class="page-breadcrumb" data-i18n-aria="pages.breadcrumbsLabel" aria-label="Breadcrumb navigation">
              <a href="../../../${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.backToHome)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <a href="../../../projects/${langQuery}" class="inline-link" data-preserve-lang>${escapeHtml(ui.projectsBreadcrumb)}</a>
              <span class="breadcrumb-sep" aria-hidden="true">/</span>
              <span class="breadcrumb-current" aria-current="page">${escapeHtml(project.title)}</span>
            </nav>

            <header class="article-header">
              <div class="detail-kicker-row">
                <p class="section-kicker">${escapeHtml(typeLabel)}</p>
                <span class="${escapeHtml(getStatusBadgeClass(project.status))}">${escapeHtml(statusLabel)}</span>
              </div>
              <h1 class="article-page-title">${escapeHtml(project.title)}</h1>
              <p class="article-page-lead">${escapeHtml(project.description)}</p>

              <div class="article-byline">
                ${metaParts.join('\n                <span class="article-meta-sep" aria-hidden="true">·</span>\n                ')}
              </div>

              ${project.attribution ? `<p class="detail-attribution">${escapeHtml(project.attribution)}</p>` : ''}
              ${renderSiblingLangsBlock('projects', project.slug, lang, siblingLangs, ui)}

              <div class="article-toolbar">
                ${project.githubUrl ? `<a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">${escapeHtml(ui.viewOnGithub)}</a>` : ''}
                ${project.liveDemoUrl ? `<a href="${escapeHtml(project.liveDemoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">${escapeHtml(ui.viewLiveDemo)}</a>` : ''}
                <button type="button" class="btn btn-secondary btn-sm share-trigger-btn">${escapeHtml(ui.shareProject)}</button>
                <button type="button" id="article-copy-url-btn" class="btn btn-ghost btn-sm">${escapeHtml(ui.copyLink)}</button>
              </div>
            </header>

            ${renderTranslationNoticesBlock(project, lang, dict)}
            ${coverMarkup}
            ${tocMarkup}

            <div class="article-prose">
${sectionsHtml.join('\n\n')}
            </div>

            ${verificationBox}
            ${renderRelatedArticlesBlock(project.relatedArticles, lang, registries, ui)}
            ${renderRelatedLabsBlock(project.relatedLabs, lang, registries, ui)}
            ${renderReferencesBlock(project.references, ui)}

            ${renderPrevNextHtml({
              prevItem: pager.prev,
              nextItem: pager.next,
              prevLabel: ui.previousLabel,
              nextLabel: ui.nextLabel,
              allHref: `../../../projects/${langQuery}`,
              allLabel: ui.allProjectsCta,
            })}
          </div>
        </article>`;

  const socialImage = resolveSocialImage(project.coverImageRaw, siteBaseUrl, project.title);
  const jsonLd = buildProjectJsonLd(project, siteBaseUrl, socialImage.url, ui);

  return renderStandaloneShellHtml({
    lang,
    contentType: 'projects',
    slug: project.slug,
    contentId: project.contentId,
    translationState: project.translationState,
    sourceLang: project.sourceLang,
    availableLangs: siblingLangs,
    pageTitle: `${project.title} — ${ui.projectsBreadcrumb}`,
    metaDescription: project.description,
    ogType: 'article',
    activeNav: 'projects',
    mainContentHtml,
    shareTitle: project.title,
    baseUrl: siteBaseUrl,
    socialImage,
    jsonLd,
    includeRss: false,
  });
}
