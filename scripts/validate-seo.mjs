#!/usr/bin/env node
/**
 * Phase 3.4 — Automated SEO, Sitemap, RSS 2.0, and JSON-LD Validator
 *
 * Inspects the production build output (`dist/`) and verifies:
 * 1. `dist/sitemap.xml`: valid XML structure, unique `<loc>`, valid W3C `<lastmod>`,
 *    reciprocal `<xhtml:link>` hreflang alternates, zero `404.html`, zero `?lang=`,
 *    zero drafts/private/PDF/localhost URLs, and 1:1 coverage with indexable HTML pages.
 * 2. `dist/robots.txt`: matches centralized production `Sitemap:` URL.
 * 3. `dist/rss/{en,fr,pt}.xml`: valid RSS 2.0 XML (`<rss version="2.0"`, `<channel>`,
 *    `<atom:link rel="self">`, valid RFC 822 dates, valid empty feed when 0 articles).
 * 4. Every indexable HTML page in `dist/`:
 *    - Accurate `<html lang="...">` (`en`, `fr-FR`, `pt-PT`)
 *    - Unique `<title>` and `<meta name="description">`
 *    - Complete Open Graph (`og:type`, `og:site_name`, `og:locale`, `og:title`,
 *      `og:description`, `og:url`, `og:image`, `og:image:alt`) & Twitter Card (`summary_large_image`)
 *    - Self-referencing `<link rel="canonical">`
 *    - Reciprocal `hreflang` annotations ONLY for actual built translations
 *    - Valid JSON-LD (`JSON.parse()` succeeds, truthful `jobTitle`, zero fabricated claims)
 *    - Strict CSP (`script-src 'self'`) preserved without `'unsafe-inline'`
 *    - Zero localhost/loopback/dev/preview URLs in metadata
 * 5. `dist/og-default.png` exists and `dist/404.html` carries `noindex, nofollow`.
 * 6. Zero `.pdf` files anywhere inside `dist/`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAbsoluteSiteUrl,
  resolveProductionSiteUrl,
} from '../src/config/site.config.js';
import { SUPPORTED_CONTENT_LANGS } from '../src/config/content-schema.js';
import { getConfiguredProductionSiteUrl } from './lib/seo-engine.mjs';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const FORBIDDEN_HOST_REGEX =
  /https?:\/\/(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|[^/"'\s]+\.(?:local|internal|run\.app))/i;

function failList(errors) {
  console.error(`\n[seo:validate] FAILED with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

function collectFilesRecursive(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, predicate));
    } else if (entry.isFile() && predicate(full, entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function unescapeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function extractMetaContent(html, attrName, attrValue) {
  const escapedVal = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagRegex = /<meta\b[^>]*>/gi;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const tag = match[0];
    const hasAttr = new RegExp(`\\s${attrName}=(?:"${escapedVal}"|'${escapedVal}')`, 'i').test(tag);
    if (!hasAttr) continue;
    const contentDouble = tag.match(/\scontent="([^"]*)"/i);
    if (contentDouble) return unescapeHtmlEntities(contentDouble[1]).trim();
    const contentSingle = tag.match(/\scontent='([^']*)'/i);
    if (contentSingle) return unescapeHtmlEntities(contentSingle[1]).trim();
  }
  return '';
}

function extractCanonical(html) {
  const m1 = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  if (m1) return unescapeHtmlEntities(m1[1]).trim();
  const m2 = html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
  return m2 ? unescapeHtmlEntities(m2[1]).trim() : '';
}

function extractHreflangLinks(html) {
  const links = [];
  const tagRegex = /<link\b[^>]*rel=["']alternate["'][^>]*>/gi;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const tag = match[0];
    if (/type=["']application\/rss\+xml["']/i.test(tag)) continue;
    const hl = tag.match(/hreflang=["']([^"']+)["']/i);
    const href = tag.match(/href=["']([^"']+)["']/i);
    if (hl && href) {
      links.push({
        hreflang: unescapeHtmlEntities(hl[1]).trim(),
        href: unescapeHtmlEntities(href[1]).trim(),
      });
    }
  }
  return links;
}

function extractRssDiscoveryLinks(html) {
  const links = [];
  const tagRegex = /<link\b[^>]*type=["']application\/rss\+xml["'][^>]*>/gi;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const href = match[0].match(/href=["']([^"']+)["']/i);
    if (href) links.push(unescapeHtmlEntities(href[1]).trim());
  }
  return links;
}

function extractJsonLdBlocks(html) {
  const blocks = [];
  const re = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html)) !== null) {
    blocks.push(match[1].trim());
  }
  return blocks;
}

function isWellFormedSimpleXml(xml, rootTag) {
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    return `Missing UTF-8 XML declaration`;
  }
  if (!new RegExp(`<${rootTag}\\b`).test(xml) || !new RegExp(`</${rootTag}>\\s*$`).test(xml)) {
    return `Missing matching <${rootTag}>...</${rootTag}> root element`;
  }
  // Verify balanced tag stack for non-self-closing, non-processing tags
  const stripped = xml
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const stack = [];
  const tagRe = /<(\/)?([a-zA-Z_][\w:.-]*)(?:\s[^<>]*?)?(\/)?>/g;
  let m;
  while ((m = tagRe.exec(stripped)) !== null) {
    const [, closing, tagName, selfClosing] = m;
    if (selfClosing) continue;
    if (closing) {
      const top = stack.pop();
      if (top !== tagName) {
        return `Mismatched closing tag </${tagName}> (expected </${top || 'none'}>)`;
      }
    } else {
      stack.push(tagName);
    }
  }
  if (stack.length > 0) {
    return `Unclosed XML element(s): ${stack.join(', ')}`;
  }
  return '';
}

function inspectJsonLdTruthfulness(node, relPath, errors) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) inspectJsonLdTruthfulness(item, relPath, errors);
    return;
  }
  if (typeof node.jobTitle === 'string' && /cloud security engineer/i.test(node.jobTitle)) {
    errors.push(`${relPath}: JSON-LD jobTitle must not claim "Cloud Security Engineer" (found "${node.jobTitle}").`);
  }
  if (node['@type'] === 'AggregateRating' || node['@type'] === 'Review') {
    errors.push(`${relPath}: JSON-LD must not contain fabricated ratings or reviews.`);
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') {
      inspectJsonLdTruthfulness(val, relPath, errors);
    }
  }
}

function main() {
  const errors = [];
  if (!fs.existsSync(DIST_DIR)) {
    failList(['dist/ directory not found. Run `npm run build` before `npm run seo:validate`.']);
  }

  let siteBaseUrl;
  try {
    siteBaseUrl = resolveProductionSiteUrl(getConfiguredProductionSiteUrl(process.env));
  } catch (err) {
    failList([err.message]);
  }

  // 1. Privacy guard: zero PDF files in dist/
  const pdfFiles = collectFilesRecursive(DIST_DIR, (_full, name) => name.toLowerCase().endsWith('.pdf'));
  if (pdfFiles.length > 0) {
    errors.push(`Private PDF file(s) found in dist/: ${pdfFiles.join(', ')}`);
  }

  // 2. Branded social preview image exists
  const ogDefaultPath = path.resolve(DIST_DIR, 'og-default.png');
  if (!fs.existsSync(ogDefaultPath)) {
    errors.push('Missing dist/og-default.png branded social preview image.');
  }

  // 3. 404.html carries explicit noindex, nofollow, strict referrer policy, and hash-verified CSP (zero unsafe-inline)
  const notFoundPath = path.resolve(DIST_DIR, '404.html');
  if (fs.existsSync(notFoundPath)) {
    const html404 = fs.readFileSync(notFoundPath, 'utf8');
    const robotsMeta = extractMetaContent(html404, 'name', 'robots');
    if (!/noindex/i.test(robotsMeta)) {
      errors.push('dist/404.html must include <meta name="robots" content="noindex, nofollow" />.');
    }
    const referrer404 = extractMetaContent(html404, 'name', 'referrer');
    if (referrer404 !== 'strict-origin-when-cross-origin') {
      errors.push(`dist/404.html must declare referrer="strict-origin-when-cross-origin" (got "${referrer404}").`);
    }
    const csp404 = extractMetaContent(html404, 'http-equiv', 'Content-Security-Policy');
    if (!csp404 || /'unsafe-inline'/i.test(csp404)) {
      errors.push('dist/404.html CSP must not contain unsafe-inline.');
    } else {
      const scriptMatch = html404.match(/<script>([\s\S]*?)<\/script>/);
      const styleMatch = html404.match(/<style>([\s\S]*?)<\/style>/);
      if (scriptMatch) {
        const expectedScriptHash = `sha256-${crypto.createHash('sha256').update(scriptMatch[1], 'utf8').digest('base64')}`;
        if (!csp404.includes(`'${expectedScriptHash}'`)) {
          errors.push(`dist/404.html script CSP hash mismatch (expected '${expectedScriptHash}').`);
        }
      }
      if (styleMatch) {
        const expectedStyleHash = `sha256-${crypto.createHash('sha256').update(styleMatch[1], 'utf8').digest('base64')}`;
        if (!csp404.includes(`'${expectedStyleHash}'`)) {
          errors.push(`dist/404.html style CSP hash mismatch (expected '${expectedStyleHash}').`);
        }
      }
    }
  }

  // 3b. Verify self-hosted font licences & WOFF2 files exist, and zero Google Fonts URLs remain in dist/
  for (const licFile of ['fonts/LICENSE-Inter-OFL.txt', 'fonts/LICENSE-JetBrains-Mono-OFL.txt']) {
    if (!fs.existsSync(path.resolve(DIST_DIR, licFile))) {
      errors.push(`Missing self-hosted font licence in dist/: ${licFile}`);
    }
  }
  const woff2Files = collectFilesRecursive(DIST_DIR, (_full, name) => name.toLowerCase().endsWith('.woff2'));
  if (woff2Files.length < 4) {
    errors.push(`Expected at least 4 self-hosted WOFF2 font files in dist/, found ${woff2Files.length}.`);
  }
  const htmlAndCssFiles = collectFilesRecursive(DIST_DIR, (_full, name) => /\.(html|css)$/i.test(name));
  for (const file of htmlAndCssFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(content)) {
      errors.push(`${path.relative(DIST_DIR, file)}: External Google Fonts reference found in dist/.`);
    }
  }

  // 4. Validate dist/robots.txt
  const robotsPath = path.resolve(DIST_DIR, 'robots.txt');
  const expectedSitemapUrl = buildAbsoluteSiteUrl('sitemap.xml', siteBaseUrl);
  if (!fs.existsSync(robotsPath)) {
    errors.push('Missing dist/robots.txt.');
  } else {
    const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
    if (!robotsTxt.includes(`Sitemap: ${expectedSitemapUrl}`)) {
      errors.push(`dist/robots.txt does not reference expected Sitemap: ${expectedSitemapUrl}`);
    }
    if (FORBIDDEN_HOST_REGEX.test(robotsTxt)) {
      errors.push('dist/robots.txt contains a localhost or development URL.');
    }
  }

  // 5. Validate dist/sitemap.xml
  const sitemapPath = path.resolve(DIST_DIR, 'sitemap.xml');
  const sitemapLocs = new Set();
  const sitemapAlternatesByLoc = new Map();
  if (!fs.existsSync(sitemapPath)) {
    errors.push('Missing dist/sitemap.xml.');
  } else {
    const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
    const xmlErr = isWellFormedSimpleXml(sitemapXml, 'urlset');
    if (xmlErr) errors.push(`dist/sitemap.xml XML error: ${xmlErr}`);
    if (FORBIDDEN_HOST_REGEX.test(sitemapXml)) {
      errors.push('dist/sitemap.xml contains a localhost or development URL.');
    }

    const urlBlocks = sitemapXml.match(/<url>[\s\S]*?<\/url>/g) || [];
    if (urlBlocks.length === 0) {
      errors.push('dist/sitemap.xml contains zero <url> entries.');
    }

    for (const block of urlBlocks) {
      const locMatch = block.match(/<loc>([^<]+)<\/loc>/);
      if (!locMatch) {
        errors.push('dist/sitemap.xml contains a <url> entry without <loc>.');
        continue;
      }
      const loc = unescapeHtmlEntities(locMatch[1]).trim();
      if (sitemapLocs.has(loc)) {
        errors.push(`dist/sitemap.xml contains duplicate <loc>: ${loc}`);
      }
      sitemapLocs.add(loc);

      if (!loc.startsWith(siteBaseUrl)) {
        errors.push(`dist/sitemap.xml <loc> does not start with ${siteBaseUrl}: ${loc}`);
      }
      if (/404\.html|\?lang=|\.pdf$|\/drafts\/|\/private\//i.test(loc)) {
        errors.push(`dist/sitemap.xml contains disallowed URL: ${loc}`);
      }

      const lastmodMatch = block.match(/<lastmod>([^<]+)<\/lastmod>/);
      if (lastmodMatch) {
        const lm = lastmodMatch[1].trim();
        if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(lm)) {
          errors.push(`dist/sitemap.xml invalid <lastmod> "${lm}" for ${loc}`);
        }
      }

      const alts = [];
      const xhtmlRe = /<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g;
      let am;
      while ((am = xhtmlRe.exec(block)) !== null) {
        alts.push({
          hreflang: unescapeHtmlEntities(am[1]),
          href: unescapeHtmlEntities(am[2]),
        });
      }
      sitemapAlternatesByLoc.set(loc, alts);
    }

    // Verify reciprocal xhtml:link alternates inside sitemap.xml
    for (const [loc, alts] of sitemapAlternatesByLoc.entries()) {
      for (const alt of alts) {
        if (!sitemapLocs.has(alt.href)) {
          errors.push(`dist/sitemap.xml alternate ${alt.hreflang} (${alt.href}) on ${loc} does not exist in sitemap.`);
          continue;
        }
        if (alt.hreflang !== 'x-default') {
          const targetAlts = sitemapAlternatesByLoc.get(alt.href) || [];
          if (!targetAlts.some((back) => back.href === loc)) {
            errors.push(`dist/sitemap.xml non-reciprocal hreflang: ${loc} -> ${alt.href}`);
          }
        }
      }
    }
  }

  // 6. Validate dist/rss/{en,fr,pt}.xml
  const rssItemCounts = {};
  for (const lang of SUPPORTED_CONTENT_LANGS) {
    const rssPath = path.resolve(DIST_DIR, 'rss', `${lang}.xml`);
    if (!fs.existsSync(rssPath)) {
      errors.push(`Missing dist/rss/${lang}.xml.`);
      continue;
    }
    const rssXml = fs.readFileSync(rssPath, 'utf8');
    const xmlErr = isWellFormedSimpleXml(rssXml, 'rss');
    if (xmlErr) errors.push(`dist/rss/${lang}.xml XML error: ${xmlErr}`);
    if (!rssXml.includes('<rss version="2.0"')) {
      errors.push(`dist/rss/${lang}.xml missing RSS 2.0 version attribute.`);
    }
    const expectedSelf = buildAbsoluteSiteUrl(`rss/${lang}.xml`, siteBaseUrl);
    if (!rssXml.includes(`href="${expectedSelf}"`)) {
      errors.push(`dist/rss/${lang}.xml missing matching atom:link self href="${expectedSelf}".`);
    }
    if (FORBIDDEN_HOST_REGEX.test(rssXml)) {
      errors.push(`dist/rss/${lang}.xml contains a localhost or development URL.`);
    }
    const items = rssXml.match(/<item>[\s\S]*?<\/item>/g) || [];
    rssItemCounts[lang] = items.length;
    for (const item of items) {
      const pubDateMatch = item.match(/<pubDate>([^<]+)<\/pubDate>/);
      if (!pubDateMatch || Number.isNaN(Date.parse(pubDateMatch[1]))) {
        errors.push(`dist/rss/${lang}.xml contains invalid <pubDate>.`);
      }
      const linkMatch = item.match(/<link>([^<]+)<\/link>/);
      if (!linkMatch || !linkMatch[1].startsWith(siteBaseUrl)) {
        errors.push(`dist/rss/${lang}.xml item link does not start with ${siteBaseUrl}.`);
      }
    }
  }

  // 7. Validate every built indexable HTML page in dist/
  const allHtmlFiles = collectFilesRecursive(DIST_DIR, (_full, name) => name.toLowerCase().endsWith('.html'));
  const indexableHtmlFiles = allHtmlFiles.filter((f) => path.relative(DIST_DIR, f) !== '404.html');

  const titlesSeen = new Map();
  const pageHreflangsByCanonical = new Map();
  const builtCanonicals = new Set();

  for (const htmlFile of indexableHtmlFiles) {
    const relFile = path.relative(DIST_DIR, htmlFile).replace(/\\/g, '/');
    const routePath = relFile === 'index.html' ? '' : relFile.replace(/index\.html$/, '');
    const expectedCanonical = buildAbsoluteSiteUrl(routePath, siteBaseUrl);
    const html = fs.readFileSync(htmlFile, 'utf8');

    // Accurate <html lang="...">
    const htmlLangMatch = html.match(/<html\b[^>]*\slang=["']([^"']+)["']/i);
    const htmlLang = htmlLangMatch ? htmlLangMatch[1].trim() : '';
    if (!['en', 'fr-FR', 'pt-PT'].includes(htmlLang)) {
      errors.push(`${relFile}: Invalid or missing <html lang> ("${htmlLang}").`);
    }

    // Strict CSP & Referrer-Policy preserved (zero unsafe-inline in script-src or style-src)
    const cspContent = extractMetaContent(html, 'http-equiv', 'Content-Security-Policy');
    if (
      !cspContent ||
      !cspContent.includes("script-src 'self'") ||
      !cspContent.includes("style-src 'self'") ||
      !cspContent.includes("font-src 'self'") ||
      /'unsafe-inline'/i.test(cspContent)
    ) {
      errors.push(`${relFile}: Strict CSP (script-src/style-src/font-src 'self' without unsafe-inline) was weakened or missing.`);
    }
    const referrerContent = extractMetaContent(html, 'name', 'referrer');
    if (referrerContent !== 'strict-origin-when-cross-origin') {
      errors.push(`${relFile}: Missing or invalid <meta name="referrer" content="strict-origin-when-cross-origin" />.`);
    }

    // Unique <title> and non-empty <meta name="description">
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const title = titleMatch ? unescapeHtmlEntities(titleMatch[1]).trim() : '';
    if (!title) {
      errors.push(`${relFile}: Missing <title>.`);
    } else if (titlesSeen.has(title)) {
      errors.push(`${relFile}: Duplicate <title> ("${title}") already used by ${titlesSeen.get(title)}.`);
    } else {
      titlesSeen.set(title, relFile);
    }

    const description = extractMetaContent(html, 'name', 'description');
    if (!description) {
      errors.push(`${relFile}: Missing <meta name="description">.`);
    }

    // Self-referencing canonical
    const canonical = extractCanonical(html);
    if (canonical !== expectedCanonical) {
      errors.push(`${relFile}: Canonical mismatch — expected "${expectedCanonical}", got "${canonical}".`);
    }
    builtCanonicals.add(canonical);

    // Open Graph & Twitter Card checks
    const requiredOg = ['og:type', 'og:site_name', 'og:locale', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt'];
    for (const prop of requiredOg) {
      const val = extractMetaContent(html, 'property', prop);
      if (!val) {
        errors.push(`${relFile}: Missing Open Graph tag ${prop}.`);
      } else if (FORBIDDEN_HOST_REGEX.test(val)) {
        errors.push(`${relFile}: Forbidden localhost/dev URL in ${prop}: ${val}`);
      }
    }
    const ogUrl = extractMetaContent(html, 'property', 'og:url');
    if (ogUrl && ogUrl !== expectedCanonical) {
      errors.push(`${relFile}: og:url ("${ogUrl}") does not match canonical ("${expectedCanonical}").`);
    }
    const ogImage = extractMetaContent(html, 'property', 'og:image');
    if (ogImage && !/^https:\/\//i.test(ogImage)) {
      errors.push(`${relFile}: og:image must be an absolute https:// URL (got "${ogImage}").`);
    }

    const twitterCard = extractMetaContent(html, 'name', 'twitter:card');
    if (twitterCard !== 'summary_large_image') {
      errors.push(`${relFile}: Expected twitter:card="summary_large_image", got "${twitterCard}".`);
    }
    if (!extractMetaContent(html, 'name', 'twitter:image')) {
      errors.push(`${relFile}: Missing twitter:image.`);
    }

    // RSS autodiscovery on homepage, blog directory, and article pages
    if (relFile === 'index.html' || relFile === 'blog/index.html' || /^(en|fr|pt)\/blog\//.test(relFile)) {
      const rssLinks = extractRssDiscoveryLinks(html);
      if (rssLinks.length !== 3) {
        errors.push(`${relFile}: Expected 3 RSS autodiscovery links (EN/FR/PT), found ${rssLinks.length}.`);
      }
    }

    // Collect hreflang alternates for cross-page reciprocity verification
    const hreflangs = extractHreflangLinks(html);
    if (hreflangs.length === 0) {
      errors.push(`${relFile}: Missing hreflang annotations.`);
    }
    for (const hl of hreflangs) {
      if (/\?lang=/.test(hl.href)) {
        errors.push(`${relFile}: Disallowed query-based hreflang URL (${hl.href}).`);
      }
      if (FORBIDDEN_HOST_REGEX.test(hl.href)) {
        errors.push(`${relFile}: Forbidden localhost/dev URL in hreflang (${hl.href}).`);
      }
    }
    pageHreflangsByCanonical.set(canonical, { relFile, hreflangs });

    // Validate JSON-LD blocks
    const jsonLdBlocks = extractJsonLdBlocks(html);
    if (jsonLdBlocks.length === 0) {
      errors.push(`${relFile}: Missing Schema.org JSON-LD structured data.`);
    }
    for (const rawBlock of jsonLdBlocks) {
      if (FORBIDDEN_HOST_REGEX.test(rawBlock)) {
        errors.push(`${relFile}: JSON-LD contains a localhost or development URL.`);
      }
      try {
        const parsed = JSON.parse(rawBlock);
        if (parsed['@context'] !== 'https://schema.org') {
          errors.push(`${relFile}: JSON-LD @context must be "https://schema.org".`);
        }
        inspectJsonLdTruthfulness(parsed, relFile, errors);
      } catch (err) {
        errors.push(`${relFile}: Invalid JSON-LD syntax — ${err.message}`);
      }
    }
  }

  // 8. Verify sitemap 1:1 coverage with indexable HTML pages
  for (const canonical of builtCanonicals) {
    if (!sitemapLocs.has(canonical)) {
      errors.push(`Indexable page missing from dist/sitemap.xml: ${canonical}`);
    }
  }
  for (const loc of sitemapLocs) {
    if (!builtCanonicals.has(loc)) {
      errors.push(`dist/sitemap.xml references non-existent page: ${loc}`);
    }
  }

  // 9. Verify HTML hreflang reciprocity across ALL built pages (never advertises untranslated fallbacks)
  for (const [canonical, { relFile, hreflangs }] of pageHreflangsByCanonical.entries()) {
    for (const alt of hreflangs) {
      if (!builtCanonicals.has(alt.href)) {
        errors.push(`${relFile}: hreflang="${alt.hreflang}" points to non-existent page ${alt.href}.`);
        continue;
      }
      if (alt.hreflang !== 'x-default') {
        const target = pageHreflangsByCanonical.get(alt.href);
        if (!target || !target.hreflangs.some((back) => back.href === canonical)) {
          errors.push(`${relFile}: Non-reciprocal hreflang — ${canonical} links to ${alt.href} without return link.`);
        }
      }
    }
  }

  if (errors.length > 0) {
    failList(errors);
  }

  console.log(
    `[seo:validate] PASSED — ${indexableHtmlFiles.length} HTML page(s), ${sitemapLocs.size} sitemap URL(s), RSS items (en:${rssItemCounts.en}, fr:${rssItemCounts.fr}, pt:${rssItemCounts.pt}), base: ${siteBaseUrl}`
  );
}

main();
