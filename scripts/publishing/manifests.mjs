/**
 * Build-time emitters for generated JSON manifests and automated SEO artifacts
 * (`sitemap.xml`, `robots.txt`, and multilingual RSS 2.0 feeds).
 */

import fs from 'node:fs';
import path from 'node:path';
import { SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';
import {
  buildSitemapXml,
  buildRobotsTxt,
  buildRssFeedXml,
} from '../lib/seo-engine.mjs';
import {
  GENERATED_DATA_DIR,
  STATIC_DIR,
  STATIC_RSS_DIR,
  ARTICLES_MANIFEST_PATH,
  PROJECTS_MANIFEST_PATH,
  LABS_MANIFEST_PATH,
} from './utils.mjs';

/**
 * Emit generated JSON manifests consumed by the homepage and directory pages.
 * @param {{
 *   publishedArticles: Array<Record<string, any>>,
 *   publishedProjects: Array<Record<string, any>>,
 *   publishedLabs: Array<Record<string, any>>,
 *   articleLangsBySlug: Map<string, string[]>,
 *   projectLangsBySlug: Map<string, string[]>,
 *   labLangsBySlug: Map<string, string[]>
 * }} params
 */
export function writeGeneratedManifests({
  publishedArticles,
  publishedProjects,
  publishedLabs,
  articleLangsBySlug,
  projectLangsBySlug,
  labLangsBySlug,
}) {
  fs.mkdirSync(GENERATED_DATA_DIR, { recursive: true });

  const articlesManifest = {
    generatedAt: new Date().toISOString(),
    translationEnabled: String(process.env.CONTENT_TRANSLATION_ENABLED || '').trim().toLowerCase() === 'true',
    totalPublished: publishedArticles.length,
    articles: publishedArticles.map((art) => ({
      contentId: art.contentId,
      slug: art.slug,
      language: art.language,
      sourceLang: art.sourceLang || art.language,
      translationState: art.translationState || 'source',
      availableLanguages: articleLangsBySlug.get(art.slug) || [art.language],
      title: art.title,
      description: art.description,
      author: art.author,
      date: art.date,
      updated: art.updated,
      category: art.category,
      tags: art.tags,
      readingTime: art.readingTime,
      coverImage: art.coverImageRaw,
      relatedProjects: art.relatedProjects,
      relatedLabs: art.relatedLabs,
      urlPath: art.urlPath,
    })),
  };
  fs.writeFileSync(ARTICLES_MANIFEST_PATH, `${JSON.stringify(articlesManifest, null, 2)}\n`, 'utf8');

  /** @type {Map<string, Record<string, any>>} */
  const projectMapById = new Map();
  for (const proj of publishedProjects) {
    if (!projectMapById.has(proj.id)) {
      projectMapById.set(proj.id, {
        id: proj.id,
        slug: proj.slug,
        sourceType: proj.sourceType,
        availableLanguages: projectLangsBySlug.get(proj.slug) || [proj.language],
        urls: {},
        titles: {},
        descriptions: {},
        status: proj.status,
        type: proj.type,
        featured: proj.featured,
        updatedAt: proj.updatedAt,
        year: proj.year,
        repository: proj.repository,
        githubUrl: proj.githubUrl,
        liveDemoUrl: proj.liveDemoUrl,
        categories: proj.categories,
        technologies: proj.technologies,
        attribution: {},
      });
    }
    const entry = projectMapById.get(proj.id);
    if (entry) {
      entry.urls[proj.language] = proj.urlPath;
      entry.titles[proj.language] = proj.title;
      entry.descriptions[proj.language] = proj.description;
      if (proj.attribution) entry.attribution[proj.language] = proj.attribution;
    }
  }

  const projectsManifest = {
    generatedAt: new Date().toISOString(),
    totalPages: publishedProjects.length,
    projects: Array.from(projectMapById.values()),
  };
  fs.writeFileSync(PROJECTS_MANIFEST_PATH, `${JSON.stringify(projectsManifest, null, 2)}\n`, 'utf8');

  /** @type {Map<string, Record<string, any>>} */
  const labMapById = new Map();
  for (const lab of publishedLabs) {
    if (!labMapById.has(lab.id)) {
      labMapById.set(lab.id, {
        id: lab.id,
        slug: lab.slug,
        sourceType: lab.sourceType,
        availableLanguages: labLangsBySlug.get(lab.slug) || [lab.language],
        urls: {},
        titles: {},
        descriptions: {},
        category: lab.category,
        additionalCategories: lab.additionalCategories,
        status: lab.status,
        difficulty: {},
        estimatedDuration: {},
        date: lab.date,
        environment: lab.environment,
        tools: lab.tools,
        githubUrl: lab.githubUrl,
      });
    }
    const entry = labMapById.get(lab.id);
    if (entry) {
      entry.urls[lab.language] = lab.urlPath;
      entry.titles[lab.language] = lab.title;
      entry.descriptions[lab.language] = lab.description;
      if (lab.difficulty) entry.difficulty[lab.language] = lab.difficulty;
      if (lab.estimatedDuration) entry.estimatedDuration[lab.language] = lab.estimatedDuration;
    }
  }

  const labsManifest = {
    generatedAt: new Date().toISOString(),
    totalPages: publishedLabs.length,
    labs: Array.from(labMapById.values()),
  };
  fs.writeFileSync(LABS_MANIFEST_PATH, `${JSON.stringify(labsManifest, null, 2)}\n`, 'utf8');
}

/**
 * Emit automated `sitemap.xml`, `robots.txt`, and localized `rss/{lang}.xml` feeds.
 * @param {{
 *   siteBaseUrl: string,
 *   publishedArticles: Array<Record<string, any>>,
 *   publishedProjects: Array<Record<string, any>>,
 *   publishedLabs: Array<Record<string, any>>
 * }} params
 */
export function writeSeoArtifacts({ siteBaseUrl, publishedArticles, publishedProjects, publishedLabs }) {
  fs.mkdirSync(STATIC_DIR, { recursive: true });
  const sitemapXml = buildSitemapXml({
    baseUrl: siteBaseUrl,
    articles: publishedArticles,
    projects: publishedProjects,
    labs: publishedLabs,
  });
  fs.writeFileSync(path.resolve(STATIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.resolve(STATIC_DIR, 'robots.txt'), buildRobotsTxt(siteBaseUrl), 'utf8');

  if (STATIC_RSS_DIR.startsWith(STATIC_DIR + path.sep) && fs.existsSync(STATIC_RSS_DIR)) {
    fs.rmSync(STATIC_RSS_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(STATIC_RSS_DIR, { recursive: true });
  for (const lang of SUPPORTED_CONTENT_LANGS) {
    const rssXml = buildRssFeedXml({
      lang,
      baseUrl: siteBaseUrl,
      articles: publishedArticles,
    });
    fs.writeFileSync(path.resolve(STATIC_RSS_DIR, `${lang}.xml`), rssXml, 'utf8');
  }
}
