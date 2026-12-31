# System Architecture

## Overview

The portfolio is a static, zero-backend web application authored in **HTML5**, **CSS3**, and **modular vanilla JavaScript (ES Modules)**, bundled with Vite into `./dist` for GitHub Pages deployment.

## Design Goals

1. **Maintainability Without Framework Overhead**: All content lives in typed/structured JSON catalogs under `src/data/` and translation dictionaries under `src/i18n/`, decoupled from rendering logic.
2. **GitHub Pages Portability**: Relative asset paths (`base: './'` in `vite.config.ts`) and query-string language routing (`?lang=en|fr|pt`) work seamlessly at both root domains and repository subpaths.
3. **Defense in Depth**: All DOM nodes are constructed via `src/utils/safeDom.js` (`document.createElement` + `textContent` + `safeHref`), eliminating HTML injection sinks.
4. **Asset Isolation**: Public static assets live exclusively in `static/` (`publicDir: 'static'`), preventing workspace-only attachments in `public/assets/aistudio/` from ever reaching `dist/`.

## Directory Responsibilities

| Path | Responsibility |
| --- | --- |
| `index.html` | Semantic 10-section page structure, CSP, SEO meta tags, `hreflang`, and Person JSON-LD |
| `src/config/site.config.js` | Centralized profile links, language flags (`en`/`fr`/`pt` active, `es` disabled), and CV file access settings |
| `src/utils/safeDom.js` | Safe element builder (`el`), strict URL validator (`safeHref`), safe external links, localization helper, clipboard/mailto helpers |
| `src/main.js` | State management, language/theme persistence, section renderers, portfolio filter/sort engine, Case Study/Article/CV/Share modals, Scroll-Spy |
| `src/styles/main.css` | Purple Imperial CSS custom properties, light/dark tokens, responsive layout rules, print protection |
| `src/data/*.json` | Curated data sources (`projects.json`, `labs.json`, `skills.json`, `certifications.json`, `experience.json`, `timeline.json`, `articles.json`) |
| `src/i18n/*.json` | Complete UI translations (`en.json`, `fr.json`, `pt.json`) |
| `static/*` | Deployed static files (`favicon.svg`, `profile-photo.jpg`, `robots.txt`, `sitemap.xml`, `404.html`) |

## Data Flow

1. On startup, `src/main.js` resolves the active theme from `localStorage` (defaulting to `light`) and active language from `?lang=` query parameter -> `localStorage` -> `en` default (never auto-redirecting based on `navigator.language`).
2. `setLanguage()` updates `<html lang>`, `<title>`, meta description, Open Graph/Twitter tags, canonical URL, static `[data-i18n]` elements, and triggers `renderAllSections()`.
3. Homepage counters are calculated dynamically from `projects.json`, `labs.json`, `articles.json`, and `certifications.json` — preventing drift or inflated statistics.
4. Empty portfolio, lab, and blog categories automatically hide their filter tabs until at least one published item belongs to them.
