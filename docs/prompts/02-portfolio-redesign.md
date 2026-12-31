# Prompt Record 02 — Portfolio Architecture, Visual Identity & Security Redesign

## Metadata

| Field | Value |
| --- | --- |
| **Document ID** | `02-portfolio-redesign` |
| **Date** | 2026-12-30 |
| **Author / Owner** | Elisângelo Afonseca Freire |
| **Target Project** | Professional Cybersecurity & Azure Cloud Security Portfolio (`elisangelo-freire-portfolio`) |
| **Review Status** | Publicly reviewed and sanitized (no private credentials, phone numbers, or internal secrets) |

## Objective

Upgrade the static portfolio and Curriculum Vitae website from a single-file layout into a maintainable, secure, accessible, and GitHub Pages-compatible HTML5, CSS3, and modular vanilla JavaScript architecture aligned with the **Purple Imperial** visual identity and honest career-transition positioning into **Cybersecurity Operations (SOC Tier 1)** and **Microsoft Azure Cloud Security**.

## Context

- Transitioning from 9+ years of teaching, academic coordination, IT training, Windows/Linux workstation support, and self-directed web development (public repositories since 2020) into cybersecurity.
- Needed clear separation between verified completed qualifications, historical educational repositories (`unverified`), active in-progress work (`Google Cybersecurity Professional Certificate`, `LAB-001` Wazuh SIEM / Linux `auditd` home lab), and planned future projects.
- Needed strict privacy controls (omitting phone number and date of birth, preventing raw PDF attachments from leaking into `dist/`) and minimal build dependencies.

## Summary of Scope & Architecture Requirements

1. **Visual System**: Purple Imperial palette (`#2E1065`, `#4C1D95`, `#B8860B`, `#805B07`, `#30343B`, `#A1A1AA`, `#F5F3FA`, `#FFFFFF`, `#18181B`), Inter + JetBrains Mono typography, light and dark modes.
2. **Navigation & Layout**: 260px fixed desktop sidebar (profile + 10 numbered sections + social/share links) and minimal top header (language switch, theme toggle, Download CV only — zero duplicate nav or name).
3. **Data-Driven Modularity**: JSON catalogs in `src/data/` for projects (7 public repos + 13 planned roadmap items), labs, 11-domain evidence-based skills, certifications, experience, timeline, and blog articles.
4. **Multilingual & Bilingual CV**: English (default), French, and European Portuguese with manual switching, `?lang=` URL support, and EN/FR CV document selector inside the protected CV modal.
5. **Application Security & SEO**: Safe DOM rendering (`textContent`/`createElement`, zero `innerHTML`/`eval`), strict CSP (`script-src 'self'`), isolated `static/` public directory, dependency cleanup, GitHub Actions CI/CD, Dependabot, `favicon.svg`, `robots.txt`, `sitemap.xml`, `404.html`, and Person JSON-LD.

## Expected Deliverables

- Modular source architecture (`index.html`, `src/config/site.config.js`, `src/styles/main.css`, `src/utils/safeDom.js`, `src/main.js`, `src/data/*.json`, `src/i18n/*.json`)
- Static SEO & error assets (`static/favicon.svg`, `static/robots.txt`, `static/sitemap.xml`, `static/404.html`, `static/profile-photo.jpg`)
- Cleaned `package.json`, `vite.config.ts`, `tsconfig.json`, `.gitignore`, `.env.example`
- CI/CD & security automation (`.github/workflows/deploy.yml`, `.github/dependabot.yml`)
- Documentation suite (`README.md`, `SECURITY.md`, `docs/*`)

## Validation & Human Review Status

| Verification Item | Status |
| --- | --- |
| Static build (`npm run build`) & TypeScript check (`npm run lint`) | Verified automated |
| Zero `innerHTML` / `eval` / phone / DOB / PDF leakage into `dist/` | Verified automated |
| Live GitHub Pages deployment & custom/subpath verification | Pending human verification after push |
| Cross-browser manual check (Chrome, Firefox, Safari, mobile iOS/Android) | Pending human verification |
| Real Lighthouse performance, accessibility & SEO audit | Pending human verification on live URL |
| Manual contrast & screen-reader keyboard audit | Pending human verification |
| Real rendered screenshots added to `docs/screenshots/` | Pending human capture post-deployment |
