#!/usr/bin/env node
/**
 * Unified Static Content Publishing Engine — CLI Orchestrator
 *
 * Coordinates standalone static multilingual HTML page generation, JSON manifests,
 * and automated SEO artifacts (`sitemap.xml`, `robots.txt`, `rss/{lang}.xml`) for:
 *   1. Technical Blog Articles:    /{lang}/blog/{slug}/index.html
 *   2. Project Case Studies:       /{lang}/projects/{slug}/index.html
 *   3. Cybersecurity Laboratories: /{lang}/labs/{slug}/index.html
 *
 * Security & Integrity Guarantees:
 * - Zero raw HTML allowed in Markdown (`html: false`).
 * - Executable JS frontmatter disabled in `gray-matter`.
 * - Strict slug, language, URL, image, and path-traversal validation.
 * - Drafts, templates (`_*`), hidden files, READMEs, planned roadmap items,
 *   and private/sensitive entries are strictly excluded from all outputs.
 * - Previously generated `/{lang}/{blog,projects,labs}/` directories are cleaned
 *   on every build so deleted or unpublished items leave zero stale HTML.
 * - Automatic translation remains disabled by default (zero API calls or credentials).
 */

import {
  cleanGeneratedSectionDirectories,
  writeScopedStaticPage,
} from './lib/content-engine.mjs';
import { getConfiguredProductionSiteUrl } from './lib/seo-engine.mjs';
import { groupLangsBySlug, buildPrevNextForList } from './publishing/utils.mjs';
import { collectPublishedArticles, buildArticleHtmlPage } from './publishing/articles.mjs';
import { collectPublishedProjects, buildProjectCaseStudyHtml } from './publishing/projects.mjs';
import { collectPublishedLabs, buildLabDetailHtml } from './publishing/labs.mjs';
import { writeGeneratedManifests, writeSeoArtifacts } from './publishing/manifests.mjs';

/**
 * Create cross-link lookup registries preferring the active language,
 * falling back to `'en'` and then the first available sibling.
 * @param {{
 *   publishedArticles: Array<Record<string, any>>,
 *   publishedProjects: Array<Record<string, any>>,
 *   publishedLabs: Array<Record<string, any>>
 * }} collections
 */
function createContentRegistries({ publishedArticles, publishedProjects, publishedLabs }) {
  return {
    /** @param {string} idOrSlug @param {string} lang */
    findProject: (idOrSlug, lang) => {
      const needle = String(idOrSlug || '').trim().toLowerCase();
      const matches = publishedProjects.filter(
        (p) => p.id.toLowerCase() === needle || p.slug.toLowerCase() === needle
      );
      return matches.find((m) => m.language === lang) || matches.find((m) => m.language === 'en') || matches[0] || null;
    },
    /** @param {string} idOrSlug @param {string} lang */
    findLab: (idOrSlug, lang) => {
      const needle = String(idOrSlug || '').trim().toLowerCase();
      const matches = publishedLabs.filter(
        (l) => l.id.toLowerCase() === needle || l.slug.toLowerCase() === needle
      );
      return matches.find((m) => m.language === lang) || matches.find((m) => m.language === 'en') || matches[0] || null;
    },
    /** @param {string} slug @param {string} lang */
    findArticle: (slug, lang) => {
      const needle = String(slug || '').trim().toLowerCase();
      const matches = publishedArticles.filter((a) => a.slug.toLowerCase() === needle);
      return matches.find((m) => m.language === lang) || matches.find((m) => m.language === 'en') || matches[0] || null;
    },
  };
}

/**
 * Generate all standalone static HTML pages, JSON manifests, sitemap, robots.txt, and RSS feeds.
 */
export function generateAllContent() {
  // 0. Resolve and strictly validate centralized production site URL (rejects localhost/dev URLs)
  const siteBaseUrl = getConfiguredProductionSiteUrl(process.env);

  // 1. Clean all generated static directories so removed/unpublished items leave zero stale pages
  cleanGeneratedSectionDirectories(['blog', 'projects', 'labs']);

  // 2. Collect all published items across articles, projects, and labs
  const publishedArticles = collectPublishedArticles();
  const publishedProjects = collectPublishedProjects();
  const publishedLabs = collectPublishedLabs();

  // 3. Cross-link lookup registries
  const registries = createContentRegistries({ publishedArticles, publishedProjects, publishedLabs });

  // 4. Emit standalone static HTML pages for Blog Articles
  const articleLangsBySlug = groupLangsBySlug(publishedArticles);
  const articlePagers = buildPrevNextForList(publishedArticles);
  for (const article of publishedArticles) {
    const siblingLangs = articleLangsBySlug.get(article.slug) || [article.language];
    const pager = articlePagers.get(`${article.language}/${article.slug}`) || { prev: null, next: null };
    const html = buildArticleHtmlPage(article, siblingLangs, pager, registries, siteBaseUrl);
    writeScopedStaticPage(article.language, 'blog', article.slug, html);
  }

  // 5. Emit standalone static HTML pages for Project Case Studies
  const projectLangsBySlug = groupLangsBySlug(publishedProjects);
  const projectPagers = buildPrevNextForList(publishedProjects);
  for (const project of publishedProjects) {
    const siblingLangs = projectLangsBySlug.get(project.slug) || [project.language];
    const pager = projectPagers.get(`${project.language}/${project.slug}`) || { prev: null, next: null };
    const html = buildProjectCaseStudyHtml(project, siblingLangs, pager, registries, siteBaseUrl);
    writeScopedStaticPage(project.language, 'projects', project.slug, html);
  }

  // 6. Emit standalone static HTML pages for Cybersecurity Labs
  const labLangsBySlug = groupLangsBySlug(publishedLabs);
  const labPagers = buildPrevNextForList(publishedLabs);
  for (const lab of publishedLabs) {
    const siblingLangs = labLangsBySlug.get(lab.slug) || [lab.language];
    const pager = labPagers.get(`${lab.language}/${lab.slug}`) || { prev: null, next: null };
    const html = buildLabDetailHtml(lab, siblingLangs, pager, registries, siteBaseUrl);
    writeScopedStaticPage(lab.language, 'labs', lab.slug, html);
  }

  // 7. Emit generated manifests consumed by homepage & directory pages
  writeGeneratedManifests({
    publishedArticles,
    publishedProjects,
    publishedLabs,
    articleLangsBySlug,
    projectLangsBySlug,
    labLangsBySlug,
  });

  // 8. Emit automated SEO artifacts (sitemap.xml, robots.txt, and multilingual RSS 2.0 feeds)
  writeSeoArtifacts({
    siteBaseUrl,
    publishedArticles,
    publishedProjects,
    publishedLabs,
  });

  console.log(
    `[content:build] Emitted ${publishedArticles.length} article page(s), ${publishedProjects.length} project case study page(s), and ${publishedLabs.length} lab page(s).`
  );
  console.log(
    `[seo:build] Emitted sitemap.xml, robots.txt, and rss/{en,fr,pt}.xml for ${siteBaseUrl}`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateAllContent();
}
