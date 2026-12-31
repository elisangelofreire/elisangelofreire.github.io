/**
 * Phase 3.4 — Automated SEO, XML Sitemap, robots.txt, RSS 2.0, and Schema.org JSON-LD Engine
 *
 * Centralizes all production URL resolution, social preview metadata, reciprocal hreflang,
 * structured data (strictly truthful, verified info only), XML sitemap, robots.txt,
 * and multilingual RSS 2.0 feed generation.
 *
 * Guarantees:
 * - Single configurable production URL via SITE_CONFIG.publicSiteUrl (or build-time SITE_URL).
 * - Preserves both root domain (elisangelofreire.github.io / elisangelofreire.com)
 *   and repository subpath (elisangelofreire.github.io/<repo>/) deployments.
 * - Rejects localhost/development/preview URLs in production metadata.
 * - Never fabricates credentials, employers, ratings, or claims "Cloud Security Engineer".
 * - Preserves strict CSP (application/ld+json is non-executable data) and CV privacy.
 */

import {
  SITE_CONFIG,
  buildAbsoluteSiteUrl,
  buildHreflangAlternates,
  resolveProductionSiteUrl,
} from '../../src/config/site.config.js';
import { SUPPORTED_CONTENT_LANGS } from '../../src/config/content-schema.js';

const PROGRAMMING_LANGUAGES = new Set([
  'javascript',
  'typescript',
  'python',
  'bash',
  'shell',
  'powershell',
  'html',
  'html5',
  'css',
  'css3',
  'sql',
  'kql',
  'yaml',
  'json',
]);

const RSS_CHANNEL_META = {
  en: {
    title: 'Elisângelo Freire — Technical Blog (English)',
    description:
      'Cybersecurity home laboratories, Linux administration, security monitoring, Microsoft Azure cloud security learning notes, and career transition insights.',
    rssLang: 'en',
  },
  fr: {
    title: 'Elisângelo Freire — Blog Technique (Français)',
    description:
      'Laboratoires de cybersécurité, administration Linux, supervision de sécurité, notes sur Microsoft Azure et reconversion professionnelle.',
    rssLang: 'fr-fr',
  },
  pt: {
    title: 'Elisângelo Freire — Blog Técnico (Português)',
    description:
      'Laboratórios de cibersegurança, administração Linux, monitorização de segurança, notas sobre Microsoft Azure e transição de carreira.',
    rssLang: 'pt-pt',
  },
};

export function getConfiguredProductionSiteUrl(env = process.env) {
  const override = env && typeof env === 'object' ? env.SITE_URL : '';
  return resolveProductionSiteUrl(override || SITE_CONFIG.publicSiteUrl);
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Safely serializes JSON-LD so `<`, `>`, `&`, and line separators can never break out
 * of a `<script type="application/ld+json">` tag.
 */
export function serializeJsonLd(schemaObj) {
  return JSON.stringify(schemaObj, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderJsonLdTag(schemaObj) {
  return `  <script type="application/ld+json">\n${serializeJsonLd(schemaObj)
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n')}\n  </script>`;
}

/**
 * Normalizes a date string to a valid W3C Datetime (`YYYY-MM-DD`, `YYYY-MM`, or `YYYY`)
 * for `<lastmod>` or Schema.org date fields. Returns empty string if invalid/absent.
 */
export function normalizeW3cDate(rawDate) {
  const value = String(rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{4}-\d{2}$/.test(value)) return value;
  if (/^\d{4}$/.test(value)) return value;
  return '';
}

/**
 * Formats an ISO date (`YYYY-MM-DD`) to RFC 822 UTC date required by RSS 2.0 `<pubDate>`.
 */
export function toRfc822Date(rawDate) {
  const value = String(rawDate || '').trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toUTCString();
  }
  return parsed.toUTCString();
}

/**
 * Resolves the absolute Open Graph / Twitter preview image URL for a page.
 * Supports an explicit per-page coverImage (https:// or safe local relative path),
 * otherwise falls back to the configured branded default social preview image (`og-default.png`).
 * Never uses private photos or certificate images unless explicitly configured.
 */
export function resolveSocialImage(rawCoverImage, baseUrl, altOverride = '') {
  const defaultPath = SITE_CONFIG.seo?.defaultSocialImagePath || 'og-default.png';
  const defaultAlt = SITE_CONFIG.seo?.defaultSocialImageAlt || SITE_CONFIG.displayName;
  const trimmed = String(rawCoverImage || '').trim();

  if (trimmed) {
    if (/^https:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' && !/^(localhost|127\.|0\.0\.0\.0)/i.test(parsed.hostname)) {
          return {
            url: parsed.href,
            alt: altOverride || defaultAlt,
            isDefault: false,
          };
        }
      } catch {
        // Fallback to default branded social preview
      }
    } else if (!trimmed.includes('..') && /\.(webp|png|jpe?g|avif)$/i.test(trimmed)) {
      const cleaned = trimmed.replace(/^(\.\.\/)+/, '').replace(/^\/+/, '').replace(/^\.\//, '');
      return {
        url: buildAbsoluteSiteUrl(cleaned, baseUrl),
        alt: altOverride || defaultAlt,
        isDefault: false,
      };
    }
  }

  return {
    url: buildAbsoluteSiteUrl(defaultPath, baseUrl),
    alt: altOverride || defaultAlt,
    width: SITE_CONFIG.seo?.defaultSocialImageWidth || 1200,
    height: SITE_CONFIG.seo?.defaultSocialImageHeight || 630,
    isDefault: true,
  };
}

/**
 * Builds `<link rel="alternate" type="application/rss+xml" ...>` autodiscovery tags
 * using centralized production URLs (root & subpath safe).
 */
export function renderRssAutodiscoveryLinks(baseUrl, preferredLang = '') {
  const ordered = preferredLang && SUPPORTED_CONTENT_LANGS.includes(preferredLang)
    ? [preferredLang, ...SUPPORTED_CONTENT_LANGS.filter((l) => l !== preferredLang)]
    : [...SUPPORTED_CONTENT_LANGS];

  return ordered
    .map((code) => {
      const relPath = SITE_CONFIG.seo?.rssFeeds?.[code] || `rss/${code}.xml`;
      const href = buildAbsoluteSiteUrl(relPath, baseUrl);
      const title = RSS_CHANNEL_META[code]?.title || `RSS (${code.toUpperCase()})`;
      return `  <link rel="alternate" type="application/rss+xml" title="${escapeXml(title)}" href="${escapeXml(href)}" />`;
    })
    .join('\n');
}

/* ==========================================================================
   Schema.org Structured Data (JSON-LD) Builders — Strictly Truthful & Verified
   ========================================================================== */

export function buildPersonSchema(baseUrl) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  return {
    '@type': 'Person',
    '@id': `${siteRoot}#person`,
    name: SITE_CONFIG.displayName,
    alternateName: SITE_CONFIG.fullName,
    url: siteRoot,
    jobTitle: 'Cybersecurity Analyst in Training',
    description:
      'Former educator and IT trainer transitioning into cybersecurity in France. Developing hands-on skills in Security Operations, Linux security, incident analysis, and Microsoft Azure Cloud Security.',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Marseille',
      addressCountry: 'FR',
    },
    email: `mailto:${SITE_CONFIG.email}`,
    sameAs: [SITE_CONFIG.githubProfileUrl, SITE_CONFIG.linkedinUrl, SITE_CONFIG.credlyUrl].filter(Boolean),
    knowsLanguage: ['Portuguese', 'French', 'English'],
    knowsAbout: [
      'Cybersecurity',
      'SOC Operations',
      'Linux Administration',
      'Endpoint Protection',
      'Network Troubleshooting',
      'Microsoft Azure Cloud Security',
      'Web Development',
    ],
  };
}

export function buildWebSiteSchema(baseUrl) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  return {
    '@type': 'WebSite',
    '@id': `${siteRoot}#website`,
    url: siteRoot,
    name: SITE_CONFIG.seo?.siteName || `${SITE_CONFIG.displayName} — Cybersecurity Portfolio`,
    description:
      'Multilingual cybersecurity portfolio, hands-on home laboratories, technical blog, and protected CV of Elisângelo Freire.',
    inLanguage: ['en', 'fr-FR', 'pt-PT'],
    author: { '@id': `${siteRoot}#person` },
  };
}

export function buildBreadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: entry.url,
    })),
  };
}

export function buildCorePageJsonLd(routeKey, baseUrl, publishedArticles = []) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const person = buildPersonSchema(siteRoot);
  const website = buildWebSiteSchema(siteRoot);

  if (routeKey === 'home') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        website,
        person,
        {
          '@type': 'ProfilePage',
          '@id': `${siteRoot}#profilepage`,
          url: siteRoot,
          name: `${SITE_CONFIG.displayName} — Cybersecurity Analyst in Training`,
          inLanguage: 'en',
          isPartOf: { '@id': `${siteRoot}#website` },
          mainEntity: { '@id': `${siteRoot}#person` },
        },
      ],
    };
  }

  if (routeKey === 'cv') {
    const cvUrl = buildAbsoluteSiteUrl('cv/', siteRoot);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        {
          '@type': 'ProfilePage',
          '@id': `${cvUrl}#profilepage`,
          url: cvUrl,
          name: `Curriculum Vitae — ${SITE_CONFIG.fullName}`,
          description:
            'Protected English and French Curriculum Vitae preview for Elisângelo Afonseca Freire — Cybersecurity Analyst in Training.',
          inLanguage: ['en', 'fr-FR'],
          isPartOf: { '@id': `${siteRoot}#website` },
          mainEntity: { '@id': `${siteRoot}#person` },
        },
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Curriculum Vitae', url: cvUrl },
        ]),
      ],
    };
  }

  if (routeKey === 'blog') {
    const blogUrl = buildAbsoluteSiteUrl('blog/', siteRoot);
    const blogEntity = {
      '@type': 'Blog',
      '@id': `${blogUrl}#blog`,
      url: blogUrl,
      name: `Technical Blog — ${SITE_CONFIG.displayName}`,
      description:
        'Technical writing directory covering cybersecurity home labs, Linux security, Microsoft Azure cloud security, and career transition notes.',
      inLanguage: ['en', 'fr-FR', 'pt-PT'],
      author: { '@id': `${siteRoot}#person` },
      isPartOf: { '@id': `${siteRoot}#website` },
    };

    if (Array.isArray(publishedArticles) && publishedArticles.length > 0) {
      blogEntity.blogPost = publishedArticles.slice(0, 12).map((art) => ({
        '@type': 'BlogPosting',
        headline: art.title,
        url: buildAbsoluteSiteUrl(art.urlPath, siteRoot),
        datePublished: art.date,
        inLanguage: SITE_CONFIG.locales[art.language]?.htmlLang || art.language,
      }));
    }

    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        blogEntity,
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Technical Blog', url: blogUrl },
        ]),
      ],
    };
  }

  if (routeKey === 'projects') {
    const projectsUrl = buildAbsoluteSiteUrl('projects/', siteRoot);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        {
          '@type': 'CollectionPage',
          '@id': `${projectsUrl}#collection`,
          url: projectsUrl,
          name: `Technical Portfolio — ${SITE_CONFIG.displayName}`,
          description:
            'Complete directory of public repositories, web development foundations, and upcoming cybersecurity and Microsoft Azure cloud security projects.',
          inLanguage: ['en', 'fr-FR', 'pt-PT'],
          author: { '@id': `${siteRoot}#person` },
          isPartOf: { '@id': `${siteRoot}#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Technical Portfolio', url: projectsUrl },
        ]),
      ],
    };
  }

  if (routeKey === 'labs') {
    const labsUrl = buildAbsoluteSiteUrl('labs/', siteRoot);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        {
          '@type': 'CollectionPage',
          '@id': `${labsUrl}#collection`,
          url: labsUrl,
          name: `Cybersecurity Labs — ${SITE_CONFIG.displayName}`,
          description:
            'Documented hands-on cybersecurity home laboratories including containerized Wazuh SIEM, Linux auditd monitoring, and incident analysis.',
          inLanguage: ['en', 'fr-FR', 'pt-PT'],
          author: { '@id': `${siteRoot}#person` },
          isPartOf: { '@id': `${siteRoot}#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Cybersecurity Labs', url: labsUrl },
        ]),
      ],
    };
  }

  if (routeKey === 'privacy') {
    const privacyUrl = buildAbsoluteSiteUrl('privacy/', siteRoot);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        {
          '@type': 'WebPage',
          '@id': `${privacyUrl}#webpage`,
          url: privacyUrl,
          name: `Privacy Policy — ${SITE_CONFIG.displayName}`,
          description:
            'Privacy and data handling notice for the static cybersecurity portfolio of Elisângelo Afonseca Freire: zero tracking, zero cookies, self-hosted fonts, and local preference storage.',
          inLanguage: ['en', 'fr-FR', 'pt-PT'],
          isPartOf: { '@id': `${siteRoot}#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Privacy Policy', url: privacyUrl },
        ]),
      ],
    };
  }

  if (routeKey === 'legal') {
    const legalUrl = buildAbsoluteSiteUrl('legal/', siteRoot);
    return {
      '@context': 'https://schema.org',
      '@graph': [
        person,
        {
          '@type': 'WebPage',
          '@id': `${legalUrl}#webpage`,
          url: legalUrl,
          name: `Legal Notice — ${SITE_CONFIG.displayName}`,
          description:
            'Legal notice, hosting information, open-source font licences, and publication details for the portfolio of Elisângelo Afonseca Freire.',
          inLanguage: ['en', 'fr-FR', 'pt-PT'],
          isPartOf: { '@id': `${siteRoot}#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Portfolio', url: siteRoot },
          { name: 'Legal Notice', url: legalUrl },
        ]),
      ],
    };
  }

  return null;
}

export function buildArticleJsonLd(article, baseUrl, socialImageUrl, uiLabels) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const articleUrl = buildAbsoluteSiteUrl(article.urlPath, siteRoot);
  const blogUrl = buildAbsoluteSiteUrl('blog/', siteRoot);
  const inLanguage = SITE_CONFIG.locales[article.language]?.htmlLang || article.language;

  const posting = {
    '@type': article.category === 'career-transition' ? 'BlogPosting' : ['BlogPosting', 'TechArticle'],
    '@id': `${articleUrl}#article`,
    headline: article.title,
    description: article.description,
    url: articleUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
    datePublished: article.date,
    dateModified: article.updated || article.date,
    inLanguage,
    articleSection: article.category,
    image: socialImageUrl,
    author: {
      '@type': 'Person',
      '@id': `${siteRoot}#person`,
      name: article.author || SITE_CONFIG.displayName,
      url: siteRoot,
    },
    publisher: {
      '@type': 'Person',
      '@id': `${siteRoot}#person`,
      name: SITE_CONFIG.displayName,
      url: siteRoot,
    },
    isPartOf: {
      '@type': 'Blog',
      '@id': `${blogUrl}#blog`,
      url: blogUrl,
    },
  };

  if (Array.isArray(article.tags) && article.tags.length > 0) {
    posting.keywords = article.tags.join(', ');
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      posting,
      buildBreadcrumbSchema([
        { name: uiLabels.backToHome, url: siteRoot },
        { name: uiLabels.blogBreadcrumb, url: blogUrl },
        { name: article.title, url: articleUrl },
      ]),
    ],
  };
}

export function buildProjectJsonLd(project, baseUrl, socialImageUrl, uiLabels) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const projectUrl = buildAbsoluteSiteUrl(project.urlPath, siteRoot);
  const projectsUrl = buildAbsoluteSiteUrl('projects/', siteRoot);
  const inLanguage = SITE_CONFIG.locales[project.language]?.htmlLang || project.language;
  const normalizedDate = normalizeW3cDate(project.updatedAt);

  const hasRepo = Boolean(project.githubUrl);
  const programmingLanguages = (project.technologies || []).filter((t) =>
    PROGRAMMING_LANGUAGES.has(String(t || '').trim().toLowerCase())
  );

  const entity = {
    '@type': hasRepo ? ['SoftwareSourceCode', 'TechArticle'] : 'TechArticle',
    '@id': `${projectUrl}#project`,
    name: project.title,
    headline: project.title,
    description: project.description,
    url: projectUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': projectUrl },
    inLanguage,
    image: socialImageUrl,
    author: {
      '@type': 'Person',
      '@id': `${siteRoot}#person`,
      name: SITE_CONFIG.displayName,
      url: siteRoot,
    },
  };

  if (hasRepo) {
    entity.codeRepository = project.githubUrl;
  }
  if (programmingLanguages.length > 0) {
    entity.programmingLanguage = programmingLanguages;
  }
  if (Array.isArray(project.technologies) && project.technologies.length > 0) {
    entity.keywords = project.technologies.join(', ');
  }
  if (normalizedDate) {
    entity.dateModified = normalizedDate;
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      entity,
      buildBreadcrumbSchema([
        { name: uiLabels.backToHome, url: siteRoot },
        { name: uiLabels.projectsBreadcrumb, url: projectsUrl },
        { name: project.title, url: projectUrl },
      ]),
    ],
  };
}

export function buildLabJsonLd(lab, baseUrl, socialImageUrl, uiLabels) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const labUrl = buildAbsoluteSiteUrl(lab.urlPath, siteRoot);
  const labsUrl = buildAbsoluteSiteUrl('labs/', siteRoot);
  const inLanguage = SITE_CONFIG.locales[lab.language]?.htmlLang || lab.language;
  const publishedDate = normalizeW3cDate(lab.date);
  const modifiedDate = normalizeW3cDate(lab.updated || lab.date);

  const entity = {
    '@type': 'TechArticle',
    '@id': `${labUrl}#lab`,
    headline: `${lab.id}: ${lab.title}`,
    description: lab.description,
    url: labUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': labUrl },
    inLanguage,
    image: socialImageUrl,
    author: {
      '@type': 'Person',
      '@id': `${siteRoot}#person`,
      name: SITE_CONFIG.displayName,
      url: siteRoot,
    },
  };

  if (lab.difficulty) {
    entity.proficiencyLevel = lab.difficulty;
  }
  if (Array.isArray(lab.tools) && lab.tools.length > 0) {
    entity.keywords = lab.tools.join(', ');
  }
  if (publishedDate) {
    entity.datePublished = publishedDate;
  }
  if (modifiedDate) {
    entity.dateModified = modifiedDate;
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      entity,
      buildBreadcrumbSchema([
        { name: uiLabels.backToHome, url: siteRoot },
        { name: uiLabels.labsBreadcrumb, url: labsUrl },
        { name: lab.id, url: labUrl },
      ]),
    ],
  };
}

/* ==========================================================================
   XML Sitemap, robots.txt & RSS 2.0 Feed Builders
   ========================================================================== */

export function buildSitemapXml({ baseUrl, articles = [], projects = [], labs = [] }) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const seenLocs = new Set();
  const entries = [];

  const pushEntry = ({ loc, lastmod = '', alternates = [] }) => {
    if (!loc || seenLocs.has(loc)) return;
    seenLocs.add(loc);
    const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
    const cleanLastmod = normalizeW3cDate(lastmod);
    if (cleanLastmod) {
      lines.push(`    <lastmod>${escapeXml(cleanLastmod)}</lastmod>`);
    }
    for (const alt of alternates) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
      );
    }
    lines.push('  </url>');
    entries.push(lines.join('\n'));
  };

  // Latest real dates for directory pages (strictly derived from actual published content)
  const latestArticleDate = articles
    .map((a) => normalizeW3cDate(a.updated || a.date))
    .filter(Boolean)
    .sort()
    .pop() || '';
  const latestProjectDate = projects
    .map((p) => normalizeW3cDate(p.updatedAt))
    .filter(Boolean)
    .sort()
    .pop() || '';
  const latestLabDate = labs
    .map((l) => normalizeW3cDate(l.updated || l.date))
    .filter(Boolean)
    .sort()
    .pop() || '';
  const latestOverallDate = [latestArticleDate, latestProjectDate, latestLabDate].filter(Boolean).sort().pop() || '';

  // 1. Core public pages (clean self-referencing canonical URLs; 404.html excluded)
  pushEntry({ loc: buildAbsoluteSiteUrl('', siteRoot), lastmod: latestOverallDate });
  pushEntry({ loc: buildAbsoluteSiteUrl('projects/', siteRoot), lastmod: latestProjectDate });
  pushEntry({ loc: buildAbsoluteSiteUrl('labs/', siteRoot), lastmod: latestLabDate });
  pushEntry({ loc: buildAbsoluteSiteUrl('blog/', siteRoot), lastmod: latestArticleDate });
  pushEntry({ loc: buildAbsoluteSiteUrl('cv/', siteRoot) });
  pushEntry({ loc: buildAbsoluteSiteUrl('privacy/', siteRoot) });
  pushEntry({ loc: buildAbsoluteSiteUrl('legal/', siteRoot) });

  // 2. Helper for standalone multilingual sections with reciprocal hreflang ONLY for actual available translations
  const addStandaloneSection = (items, sectionName, getLastmod) => {
    const langsBySlug = new Map();
    for (const item of items) {
      if (!langsBySlug.has(item.slug)) langsBySlug.set(item.slug, []);
      if (!langsBySlug.get(item.slug).includes(item.language)) {
        langsBySlug.get(item.slug).push(item.language);
      }
    }

    for (const item of items) {
      const availableLangs = langsBySlug.get(item.slug) || [item.language];
      const alternates = buildHreflangAlternates(`${sectionName}/${item.slug}`, availableLangs, siteRoot);
      pushEntry({
        loc: buildAbsoluteSiteUrl(item.urlPath, siteRoot),
        lastmod: getLastmod(item),
        alternates,
      });
    }
  };

  addStandaloneSection(articles, 'blog', (a) => a.updated || a.date);
  addStandaloneSection(projects, 'projects', (p) => p.updatedAt);
  addStandaloneSection(labs, 'labs', (l) => l.updated || l.date);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const sitemapUrl = buildAbsoluteSiteUrl('sitemap.xml', siteRoot);
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemapUrl}`, ''].join('\n');
}

export function buildRssFeedXml({ lang, baseUrl, articles = [] }) {
  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const channel = RSS_CHANNEL_META[lang] || RSS_CHANNEL_META.en;
  const feedRel = SITE_CONFIG.seo?.rssFeeds?.[lang] || `rss/${lang}.xml`;
  const feedUrl = buildAbsoluteSiteUrl(feedRel, siteRoot);
  const blogUrl = buildAbsoluteSiteUrl('blog/', siteRoot);

  const langArticles = articles
    .filter((a) => a.language === lang)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const lastBuildDate =
    langArticles.length > 0 ? toRfc822Date(langArticles[0].updated || langArticles[0].date) : new Date().toUTCString();

  const itemBlocks = langArticles.map((art) => {
    const link = buildAbsoluteSiteUrl(art.urlPath, siteRoot);
    const categories = Array.from(new Set([art.category, ...(art.tags || [])].filter(Boolean)));
    return [
      '    <item>',
      `      <title>${escapeXml(art.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${escapeXml(toRfc822Date(art.date))}</pubDate>`,
      `      <description>${escapeXml(art.description)}</description>`,
      ...categories.map((cat) => `      <category>${escapeXml(cat)}</category>`),
      '    </item>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(channel.title)}</title>`,
    `    <link>${escapeXml(blogUrl)}</link>`,
    `    <description>${escapeXml(channel.description)}</description>`,
    `    <language>${escapeXml(channel.rssLang)}</language>`,
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    '    <generator>Elisangelo Freire Portfolio Static Engine</generator>',
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    ...itemBlocks,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

/* ==========================================================================
   Core MPA HTML Head Synchronization (Eliminates Hardcoded Domain Duplication)
   ========================================================================== */

const CORE_PAGE_SEO_META = {
  home: {
    routePath: '',
    ogType: 'website',
    title: 'Elisângelo Freire — Cybersecurity Analyst in Training | Security Operations · Linux · Azure Cloud Security',
    description:
      'Former educator and IT trainer transitioning into cybersecurity in France. Developing hands-on skills in Linux security, security monitoring, incident analysis, and Microsoft Azure Cloud Security.',
    includeRss: true,
  },
  blog: {
    routePath: 'blog/',
    ogType: 'website',
    title: 'Technical Blog — Elisângelo Freire | Cybersecurity & Azure Security',
    description:
      'Technical writing directory covering cybersecurity home labs, Linux security, Microsoft Azure cloud security, and career transition notes.',
    includeRss: true,
  },
  projects: {
    routePath: 'projects/',
    ogType: 'website',
    title: 'Technical Portfolio — Elisângelo Freire | Projects & Case Studies',
    description:
      'Complete directory of public repositories, web development foundations, and upcoming cybersecurity and Microsoft Azure cloud security projects.',
    includeRss: false,
  },
  labs: {
    routePath: 'labs/',
    ogType: 'website',
    title: 'Cybersecurity Labs — Elisângelo Freire | Wazuh SIEM & Linux Security',
    description:
      'Documented hands-on cybersecurity home laboratories including containerized Wazuh SIEM, Linux auditd monitoring, and incident analysis.',
    includeRss: false,
  },
  cv: {
    routePath: 'cv/',
    ogType: 'profile',
    title: 'Curriculum Vitae — Elisângelo Afonseca Freire | Cybersecurity Analyst in Training',
    description:
      'Protected English and French Curriculum Vitae for Elisângelo Afonseca Freire — Cybersecurity Analyst in Training, Security Operations, Linux, and Azure Cloud Security.',
    includeRss: false,
  },
  privacy: {
    routePath: 'privacy/',
    ogType: 'website',
    title: 'Privacy Policy — Elisângelo Freire | Static Portfolio & Data Handling',
    description:
      'Privacy notice describing how this static cybersecurity portfolio handles hosting logs, browser localStorage preferences, self-hosted fonts, client-side mailto forms, and external links.',
    includeRss: false,
  },
  legal: {
    routePath: 'legal/',
    ogType: 'website',
    title: 'Legal Notice — Elisângelo Freire | Publisher, Hosting & Font Licences',
    description:
      'Legal notice, static hosting information, open-source font licences, and publication details for Elisângelo Afonseca Freire.',
    includeRss: false,
  },
};

/**
 * Generates the centralized SEO `<head>` block (title, description, Open Graph,
 * Twitter Card, self-referencing canonical, hreflang, RSS autodiscovery, and JSON-LD)
 * for any of the 5 core MPA HTML entry points (`index.html`, `blog/index.html`,
 * `projects/index.html`, `labs/index.html`, `cv/index.html`).
 */
export function buildCorePageSeoHeadBlock(routeKey, { baseUrl, publishedArticles = [] }) {
  const meta = CORE_PAGE_SEO_META[routeKey];
  if (!meta) return '';

  const siteRoot = resolveProductionSiteUrl(baseUrl);
  const canonicalUrl = buildAbsoluteSiteUrl(meta.routePath, siteRoot);
  const socialImage = resolveSocialImage('', siteRoot);
  const siteName = SITE_CONFIG.seo?.siteName || `${SITE_CONFIG.displayName} — Cybersecurity Portfolio`;
  const jsonLd = buildCorePageJsonLd(routeKey, siteRoot, publishedArticles);

  const lines = [
    `  <title>${escapeXml(meta.title)}</title>`,
    `  <meta name="description" content="${escapeXml(meta.description)}" />`,
    `  <meta name="author" content="${escapeXml(SITE_CONFIG.displayName)}" />`,
    `  <meta property="og:type" content="${escapeXml(meta.ogType)}" />`,
    `  <meta property="og:site_name" content="${escapeXml(siteName)}" />`,
    `  <meta property="og:locale" content="en_US" />`,
    `  <meta property="og:title" content="${escapeXml(meta.title)}" />`,
    `  <meta property="og:description" content="${escapeXml(meta.description)}" />`,
    `  <meta property="og:url" content="${escapeXml(canonicalUrl)}" />`,
    `  <meta property="og:image" content="${escapeXml(socialImage.url)}" />`,
    `  <meta property="og:image:width" content="${socialImage.width}" />`,
    `  <meta property="og:image:height" content="${socialImage.height}" />`,
    `  <meta property="og:image:alt" content="${escapeXml(socialImage.alt)}" />`,
    `  <meta name="twitter:card" content="summary_large_image" />`,
    `  <meta name="twitter:title" content="${escapeXml(meta.title)}" />`,
    `  <meta name="twitter:description" content="${escapeXml(meta.description)}" />`,
    `  <meta name="twitter:image" content="${escapeXml(socialImage.url)}" />`,
    `  <meta name="twitter:image:alt" content="${escapeXml(socialImage.alt)}" />`,
    `  <link rel="canonical" href="${escapeXml(canonicalUrl)}" id="canonical-link" />`,
    `  <link rel="alternate" hreflang="en" href="${escapeXml(canonicalUrl)}" />`,
    `  <link rel="alternate" hreflang="x-default" href="${escapeXml(canonicalUrl)}" />`,
  ];

  if (meta.includeRss) {
    lines.push(renderRssAutodiscoveryLinks(siteRoot, 'en'));
  }

  if (jsonLd) {
    lines.push(renderJsonLdTag(jsonLd));
  }

  return lines.join('\n');
}
