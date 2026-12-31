# Automated SEO, RSS 2.0, Sitemap, and Structured Data Guide

This document explains how search engine optimization, multilingual discovery (`hreflang`), XML sitemaps, `robots.txt`, social media previews, Schema.org JSON-LD structured data, and RSS 2.0 feeds work in Elisângelo Freire's static portfolio, as well as how to migrate to a custom domain and connect search engine webmaster tools when ready.

---

## 1. Centralized Production Domain Configuration

All production URLs across the website are controlled from a **single source of truth**:

- **Default configuration**: `SITE_CONFIG.publicSiteUrl` in `src/config/site.config.js` (currently `https://elisangelofreire.github.io/`).
- **Optional build-time override**: `SITE_URL` environment variable (documented in `.env.example`).

Every SEO artifact automatically derives its URLs from this single setting:
- Core pages (`/`, `/blog/`, `/projects/`, `/labs/`, `/cv/`) via the Vite `centralizedSeoHeadPlugin` (`vite.config.ts`)
- Standalone multilingual pages (`/{lang}/blog/{slug}/`, `/{lang}/projects/{slug}/`, `/{lang}/labs/{slug}/`) via `scripts/generate-content.mjs`
- `static/sitemap.xml` → `dist/sitemap.xml`
- `static/robots.txt` → `dist/robots.txt`
- `static/rss/{en,fr,pt}.xml` → `dist/rss/{en,fr,pt}.xml`
- Open Graph (`og:url`, `og:image`), Twitter Cards (`twitter:image`), canonical links, `hreflang` alternates, and Schema.org JSON-LD `@id` / `url` values.

### Localhost & Development URL Protection

`resolveProductionSiteUrl()` strictly validates the configured site URL before every build:
- Requires `https://` protocol.
- Rejects `localhost`, `127.0.0.1`, `0.0.0.0`, `[::1]`, `.local`, `.internal`, and temporary preview hostnames.
- Never injects development server URLs into production HTML, XML sitemaps, `robots.txt`, RSS feeds, or JSON-LD.

### Migrating to `https://elisangelofreire.com/`

When you are ready to switch from GitHub Pages' default domain to your custom domain:

1. Update `publicSiteUrl` in `src/config/site.config.js`:
   ```js
   publicSiteUrl: 'https://elisangelofreire.com/',
   ```
   *(Or pass `SITE_URL=https://elisangelofreire.com/` in your CI/CD build environment.)*
2. Add your `CNAME` file (`elisangelofreire.com`) to `static/CNAME` and configure DNS records + HTTPS enforcement in GitHub Pages settings.
3. Run a fresh build and validate:
   ```bash
   npm run build
   npm run seo:validate
   ```
No manual find-and-replace across HTML files, `sitemap.xml`, `robots.txt`, or RSS feeds is required.

### Repository Subpath Compatibility

If the site is ever hosted under a GitHub Pages project subpath (for example, `https://elisangelofreire.github.io/portfolio/`):
- Set `publicSiteUrl: 'https://elisangelofreire.github.io/portfolio/'` (or `SITE_URL=https://elisangelofreire.github.io/portfolio/`).
- `buildAbsoluteSiteUrl()` preserves the subpath cleanly across canonicals, `hreflang`, `og:image`, `sitemap.xml`, `robots.txt`, RSS feeds, and JSON-LD.
- Internal assets and navigation use relative Vite paths (`base: './'`) so scripts, stylesheets, images, and RSS links resolve identically on both root domains and subpaths.

---

## 2. Automated XML Sitemap and `robots.txt`

Every `npm run content:build` or `npm run build` regenerates:

- `static/sitemap.xml` (copied to `dist/sitemap.xml`)
- `static/robots.txt` (copied to `dist/robots.txt`)

### Inclusion & Exclusion Rules

- **Included**:
  - Core public pages: `/`, `/projects/`, `/labs/`, `/blog/`, `/cv/`
  - Published standalone articles (`/{lang}/blog/{slug}/`)
  - Published project case studies (`/{lang}/projects/{slug}/`)
  - Published cybersecurity laboratories (`/{lang}/labs/{slug}/`)
  - Accurate `<lastmod>` dates derived from real content dates (`updated` / `date` / `updatedAt`)
  - `<xhtml:link rel="alternate" hreflang="...">` entries for **actual available translations only**
- **Strictly excluded**:
  - Drafts (`status: draft`), templates (`_*`), `README.md`, `content/*/drafts/`, `content/*/private/`
  - Planned/unpublished roadmap items and private/sensitive entries
  - `404.html` (which also explicitly declares `<meta name="robots" content="noindex, nofollow" />`)
  - Query-parameter duplicates (`?lang=fr`, `?lang=pt`)
  - Private PDFs (zero `.pdf` files are permitted in `dist/`)

Deleted or unpublished content is automatically removed from `sitemap.xml` and `dist/` on the next build.

---

## 3. Multilingual SEO & Query-Based Language Audit

### Standalone Content (`/{lang}/{blog,projects,labs}/{slug}/`)

- Emits accurate `<html lang="...">`: `en`, `fr-FR`, and `pt-PT`.
- Emits self-referencing `<link rel="canonical">`.
- Emits reciprocal `hreflang` links (`en`, `fr-FR`, `pt-PT`, plus `x-default`) **strictly for languages where a published static page actually exists**.
- Untranslated fallback pages are **never** advertised in `hreflang` or `sitemap.xml`.

### Core Directory Pages (`/`, `/blog/`, `/projects/`, `/labs/`, `/cv/`)

- Core directory pages serve static English HTML with instant client-side EN/FR/PT switching (`?lang=fr`, `?lang=pt`, and `localStorage` preference).
- **Backward compatibility**: `?lang=en|fr|pt` continues to work seamlessly for visitors and shared links.
- **Canonical hygiene**: Client-side language switching no longer mutates `<link rel="canonical">` to a `?lang=` query URL, and core pages no longer emit non-reciprocal `?lang=` `hreflang` annotations. Search engines always see a clean, stable, self-referencing canonical URL per directory page while indexing full static localized pages under `/en/`, `/fr/`, and `/pt/`.

---

## 4. Social Media Preview Image Configuration

All indexable pages emit Open Graph (`og:type`, `og:site_name`, `og:locale`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:alt`) and Twitter Cards (`twitter:card="summary_large_image"`, `twitter:image`, `twitter:image:alt`).

- **Default branded social preview**: `static/og-default.png` (`1200 × 630` PNG, Imperial Purple `#2E1065` & Antique Gold `#B8860B`, displaying the `EAF` monogram, name, and truthful positioning `"Cybersecurity Analyst in Training"`). No private photos or certificate images are used.
- **Per-page cover image override**: Add `coverImage` to the YAML frontmatter of any article, project case study, or lab Markdown file (either a safe relative site image path such as `images/my-diagram.png` placed in `static/`, or an explicit `https://` URL). If omitted, the page automatically falls back to `og-default.png`.
- **Customizing defaults**: Edit `SITE_CONFIG.seo` in `src/config/site.config.js`.

---

## 5. Structured Data (Schema.org JSON-LD)

JSON-LD is emitted inside `<script type="application/ld+json">` tags (non-executable data per W3C CSP, preserving strict `script-src 'self'` without `'unsafe-inline'`).

| Page Type | Schema.org Types |
| --- | --- |
| Homepage (`/`) | `WebSite`, `Person`, `ProfilePage` |
| CV (`/cv/`) | `Person`, `ProfilePage`, `BreadcrumbList` |
| Blog Directory (`/blog/`) | `Person`, `Blog` (+ `blogPost` items when published), `BreadcrumbList` |
| Projects & Labs Directories | `Person`, `CollectionPage`, `BreadcrumbList` |
| Blog Articles | `BlogPosting` (+ `TechArticle` for technical categories), `BreadcrumbList` |
| Project Case Studies | `SoftwareSourceCode` (when a GitHub repository exists) + `TechArticle`, `BreadcrumbList` |
| Cybersecurity Laboratories | `TechArticle`, `BreadcrumbList` |

All structured data reflects strictly verified, visible portfolio information (e.g., `jobTitle: "Cybersecurity Analyst in Training"`, Marseille, France, verified GitHub/LinkedIn/Credly profiles) with zero invented credentials, employers, or ratings.

---

## 6. Automated Multilingual RSS 2.0 Feeds

Every build generates three separate, valid RSS 2.0 feeds:

- **English**: `/rss/en.xml`
- **French**: `/rss/fr.xml`
- **European Portuguese**: `/rss/pt.xml`

Features:
- Valid empty RSS 2.0 `<channel>` XML when a language has zero published articles.
- Automatically populated with `<item>` entries (`title`, `link`, `guid`, RFC 822 `pubDate`, `description`, `category`) whenever Markdown articles are published under `content/articles/`.
- Autodiscovery `<link rel="alternate" type="application/rss+xml">` tags are embedded in `/`, `/blog/`, and every standalone article page.
- A discreet **RSS Feed** link appears in the Technical Blog header (on both the homepage and `/blog/`) and automatically follows the visitor's active language (`EN`/`FR`/`PT`).

---

## 7. Google Search Console Setup (When Ready to Index)

Do **not** perform these steps until the site is deployed publicly to your target domain:

1. Open [Google Search Console](https://search.google.com/search-console/).
2. Add a property:
   - **Recommended for custom domain (`elisangelofreire.com`)**: Choose **Domain property** and verify ownership via the DNS `TXT` record at your registrar.
   - **For `elisangelofreire.github.io`**: Choose **URL prefix** (`https://elisangelofreire.github.io/`) and verify via the HTML verification file placed in `static/` (or HTML verification meta tag).
3. Once verified, open **Indexing → Sitemaps** and submit:
   ```text
   https://elisangelofreire.github.io/sitemap.xml
   ```
   *(Or `https://elisangelofreire.com/sitemap.xml` after custom domain migration.)*
4. Use **URL Inspection** on `/`, `/blog/`, `/projects/`, `/labs/`, and a sample standalone page to confirm Google reads the canonical URL, `hreflang`, and JSON-LD cleanly.

---

## 8. Bing Webmaster Tools Setup (When Ready to Index)

1. Open [Bing Webmaster Tools](https://www.bing.com/webmasters/).
2. Either import your verified property directly from Google Search Console, or add the site manually and verify via DNS `CNAME`/`TXT` or `static/BingSiteAuth.xml`.
3. Under **Sitemaps**, submit:
   ```text
   https://elisangelofreire.github.io/sitemap.xml
   ```
4. Review **URL Inspection** and **Site Scan** after initial crawling to monitor indexing health.

---

## 9. SEO Validation and Ongoing Maintenance

### Local Automated Validation

Run the full production build and automated SEO validator before pushing changes:

```bash
npm run build
npm run seo:validate
npm run lint
```

`npm run seo:validate` automatically verifies:
- XML well-formedness for `dist/sitemap.xml` and `dist/rss/{en,fr,pt}.xml`
- Exact `robots.txt` `Sitemap:` URL match
- 1:1 parity between `sitemap.xml` and built indexable HTML pages
- Self-referencing canonicals and reciprocal `hreflang` across every page
- Unique `<title>`, non-empty `<meta name="description">`, Open Graph, and `summary_large_image` Twitter Cards
- Valid, truthful Schema.org JSON-LD on every indexable page
- Strict CSP (`script-src 'self'`), zero localhost/dev URLs, `404.html` `noindex`, and zero `.pdf` leaks

### Post-Deployment Online Checks (Manual)

After publishing to GitHub Pages or your custom domain, optionally spot-check live URLs with:
- **Google Rich Results Test** (validates live JSON-LD `BreadcrumbList` and article schemas)
- **Schema.org Validator** (validates full `@graph` entities including `Person`, `WebSite`, `Blog`, `TechArticle`, and `SoftwareSourceCode`)
- **W3C Feed Validation Service** (validates live `/rss/en.xml`, `/rss/fr.xml`, `/rss/pt.xml`)
- **LinkedIn Post Inspector** / **Open Graph preview debuggers** (verifies `og-default.png` rendering and social card metadata)
