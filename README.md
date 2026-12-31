# Elisângelo Freire — Cybersecurity & Azure Cloud Security Portfolio

A static, multilingual professional portfolio and Curriculum Vitae website built with semantic HTML5, modern CSS3, and modular vanilla JavaScript — designed around the **Purple Imperial** visual identity and hardened for **GitHub Pages** deployment.

---

## 1. Project Overview

This website documents the career transition of **Elisângelo Freire** (based in Marseille, France) from over nine years in education, academic coordination, IT training, workstation support, and self-directed web development into **Cybersecurity Operations (SOC Tier 1 / Junior Cybersecurity Analyst / IT Security Technician)** and, long term, **Microsoft Azure Cloud Security Engineering**.

The site serves recruiters, SOC leads, hiring managers, and cybersecurity peers with transparent, evidence-based documentation — explicitly separating verified completed credentials, unverified historical learning repositories, active in-progress studies/labs, and planned future work.

## 2. Positioning & Credibility Principles

- **Immediate Career Targets**: Junior Cybersecurity Analyst, SOC Analyst Tier 1, IT Security Technician, Information Security Analyst.
- **Long-Term Objective**: Cloud Security Engineer specializing in Microsoft Azure.
- **No Fabricated Metrics**: All homepage counters are computed directly from published JSON entries. Completion percentages for ongoing courses, fictional testimonials, synthetic Lighthouse scores, and unverified lab results are strictly excluded.
- **Transparent Attribution**: Historical educational repositories (Codecademy, freeCodeCamp, W3Schools, Udemy) are clearly labeled with original attribution and GitHub repository update timestamps (not claimed as creation dates or production deployments).

## 3. Live Deployment & Compatibility

- **Target Hosting**: GitHub Pages (`https://elisangelofreire.github.io/` or project subpath).
- **Relative Asset Resolution**: Built with `base: './'` in `vite.config.ts` and `?lang=en|fr|pt` query routing so the bundle works identically at root domains and repository subpaths.
- **Static & Zero-Backend**: Runs completely client-side with no server, no database, and no runtime external API dependencies.

## 4. Architecture & Technology Stack

- **HTML5**: Semantic 10-section landmark architecture (`index.html`).
- **CSS3**: Handcrafted Purple Imperial design system with CSS custom properties, light/dark modes, responsive grids, and print protection (`src/styles/main.css`).
- **Vanilla ES Modules**: Strict DOM API rendering (`src/main.js`, `src/utils/safeDom.js`) with zero frameworks.
- **Structured Local Data**: Modular JSON catalogs in `src/data/` and translation dictionaries in `src/i18n/`.
- **Build Tooling**: Minimal Vite + TypeScript typecheck (`vite`, `typescript`, `esbuild` as devDependencies only).

See [`docs/architecture/architecture.md`](docs/architecture/architecture.md) for full details.

## 5. Visual Identity — Purple Imperial

| Token | Hex | Role |
| --- | --- | --- |
| Primary Purple Imperial | `#2E1065` | Sidebar, primary actions, headings |
| Secondary Purple | `#4C1D95` | Hover states, dark-mode primary controls |
| Antique Gold | `#B8860B` | Subtle borders, structural accents |
| Accessible Dark Gold | `#805B07` | High-contrast light-mode labels |
| Graphite | `#30343B` | Secondary editorial body copy |
| Gray | `#A1A1AA` | Muted metadata |
| Lavender Background | `#F5F3FA` | Alternating section surface |
| White | `#FFFFFF` | Primary light surface |
| Soft Black | `#18181B` | Primary text / dark theme canvas |

Full palette guidelines, distribution targets (~65% white/lavender, ~25% purple, ~7% graphite, ~3% gold), and typography details are documented in [`docs/design/purple-imperial.md`](docs/design/purple-imperial.md).

## 6. Key Implemented Features

- **Fixed 260px Desktop Sidebar + Responsive Mobile Drawer**: Portrait, positioning, location, numbered 10-section navigation with Scroll-Spy, and GitHub/LinkedIn/Credly/Share links.
- **Minimal Top Header**: Contains only language selector (`EN | FR | PT`), light/dark theme toggle, and `Download CV` action (plus mobile menu button on `<1024px`).
- **Evidence-Based Skills Matrix**: 11 technical and transferable skill domains using qualitative proficiency tiers (`Learning`, `Foundational`, `Hands-on`, `Applied`, `Professional experience`) linked to verifiable evidence — zero arbitrary percentage bars.
- **Curated Technical Portfolio**: 7 public GitHub repositories with dynamic category tabs (empty categories auto-hide), technology/type/status/year filtering, sorting, 13-section Case Study modal, and a clearly separated **Planned Roadmap** section.
- **Cybersecurity Labs**: Structured lab showcase featuring active home lab `LAB-001` (Containerized Wazuh SIEM & Linux `auditd`, status: `in-progress`).
- **7-Stage Learning Journey Timeline**: Chronological progression from 2020 through Long-Term Azure Cloud Security objective.
- **Certifications & Education**: Interactive certificate gallery organized across 7 categories (`Academic Education`, `Professional Training`, `Cybersecurity`, `Artificial Intelligence`, `Career Development`, `Languages`, `Cloud Computing`) with status and category filtering, Amazon-style desktop hover magnification, and an accessible zoom/pan/touch Lightbox. Includes completed **CLOE Français B1**, Google credentials, active Google Cybersecurity studies, and planned Azure certifications. See [`docs/certificates-management.md`](docs/certificates-management.md).
- **Professional Experience, Languages & Communication**: Verified history without phone number or date of birth, plus a dedicated Languages & Communication summary (`Portuguese — Advanced`, `French — B1 Intermediate, CLOE Certified`, `English — Intermediate`) linked directly to the `cloe-french-b1` certificate record alongside the CEFR breakdown table.
- **Technical Blog Architecture**: Ready-to-use structured article reader with honest empty state and clearly labeled planned topics (zero fictional articles).
- **Multilingual EN / FR / PT + Bilingual EN / FR CV Modal**: Manual language switching with `?lang=` URL support, `localStorage` persistence, and protected CV preview / PDF authorization workflow.

## 7. Multilingual & CV System

- **Active Languages**: English (`en`, default), French (`fr`), European Portuguese (`pt`).
- **Disabled Language**: Spanish (`es`) is intentionally disabled in `src/config/site.config.js` until complete translations exist.
- **No Forced Auto-Redirect**: Browser language is never silently redirected; users choose via the header toggle or direct `?lang=en|fr|pt` URLs.
- **CV Document Language**: The CV modal automatically selects the **French CV** when browsing in French and the **English CV** when browsing in English or Portuguese, while allowing manual EN/FR toggling inside the modal.

## 8. Security & Privacy Controls

- Safe DOM node rendering only (`textContent`, `createElement`) — zero `innerHTML` or `eval`.
- Strict URL validation (`safeHref`) preventing `javascript:` or `data:` injection.
- Content Security Policy (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`).
- Isolated Vite `publicDir: 'static'` preventing private workspace files from entering `dist/`.
- Automated GitHub Actions check blocking deployment if any `.pdf` file appears inside `dist/`.
- Personal phone number and date of birth omitted across the entire codebase.

See [`SECURITY.md`](SECURITY.md) and [`docs/security/security-checklist.md`](docs/security/security-checklist.md).

## 9. Repository Structure

```text
.
├── .github/
│   ├── dependabot.yml
│   └── workflows/deploy.yml
├── docs/
│   ├── architecture/architecture.md
│   ├── certificates-management.md
│   ├── design/purple-imperial.md
│   ├── prompts/02-portfolio-redesign.md
│   ├── screenshots/README.md
│   ├── security/security-checklist.md
│   └── testing/validation-checklist.md
├── public/
│   └── certificates/
│       ├── academic/
│       ├── ai/
│       ├── career/
│       ├── cloud/
│       ├── cybersecurity/
│       ├── languages/
│       └── professional/
├── src/
│   ├── components/certificateGallery.js
│   ├── config/site.config.js
│   ├── data/
│   │   ├── articles.json
│   │   ├── certifications.json
│   │   ├── experience.json
│   │   ├── labs.json
│   │   ├── projects.json
│   │   ├── skills.json
│   │   └── timeline.json
│   ├── i18n/
│   │   ├── en.json
│   │   ├── fr.json
│   │   └── pt.json
│   ├── styles/main.css
│   ├── utils/safeDom.js
│   └── main.js
├── static/
│   ├── 404.html
│   ├── favicon.svg
│   ├── profile-photo.jpg
│   ├── robots.txt
│   └── sitemap.xml
├── index.html
├── package.json
├── README.md
├── SECURITY.md
├── tsconfig.json
└── vite.config.ts
```

## 10. Local Development

Prerequisites: Node.js `>= 20` and npm.

```bash
# Install build tooling
npm install

# Run local development server (port 3000)
npm run dev

# Run TypeScript check
npm run lint

# Build production static bundle into ./dist
npm run build

# Preview built ./dist locally
npm run preview
```

## 11. Configuration (`src/config/site.config.js`)

Centralized configuration controls:
- Public profile URLs (GitHub, LinkedIn, Credly, contact email)
- Public canonical site URL (`publicSiteUrl`)
- Active vs disabled languages (`supportedLangs`, `disabledLangs`)
- Optional redacted PDF download URLs or cloud request URLs (`cvFiles.en`, `cvFiles.fr`)

## 12. Adding Projects

Edit `src/data/projects.json` and append a new object to the `"projects"` array:
- Provide localized `displayName` and `shortDescription` (`en`, `fr`, `pt`)
- Set exact GitHub `repository` slug (the full URL is constructed via `buildGitHubRepoUrl`)
- Set honest `type`, `status`, `categories`, `technologies`, `updatedAt`, `year`, `featured`, and `published: true`
- Populate applicable `caseStudy` sections; empty categories appear automatically as soon as at least one published project references them.

## 13. Adding Cybersecurity Labs

Edit `src/data/labs.json` and append to `"labs"` using the structured schema (`id`, `title`, `category`, `additionalCategories`, `date`, `status`, `published`, `difficulty`, `estimatedDuration`, `environment`, `tools`, `learningObjectives`, `implementation`, `evidence`, `results`, `lessonsLearned`, `relatedSkills`, optional `githubUrl`). Never include private IPs, hostnames, credentials, or sensitive host logs.

## 14. Publishing Technical Articles

Edit `src/data/articles.json` and add an entry to `"articles"` with `"published": true`, localized `title`, `summary`, `category`, `date`, `readingTime`, `tags`, structured `sections` (`heading`, `paragraphs`, optional `code`), `relatedProjects`, and `references`. The blog category tabs and Article Reader modal activate automatically.

## 15. Deployment to GitHub Pages

1. Push the repository to GitHub on branch `main`.
2. In GitHub repository settings, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. The workflow `.github/workflows/deploy.yml` runs `npm ci`, `npm run lint`, `npm run build`, verifies no `.pdf` files exist in `dist/`, and deploys `./dist` to GitHub Pages.
4. Update `publicSiteUrl` in `src/config/site.config.js`, `static/robots.txt`, `static/sitemap.xml`, and `index.html` canonical/hreflang links if deploying to a custom domain or subpath.

## 16. Testing & Verification

See [`docs/testing/validation-checklist.md`](docs/testing/validation-checklist.md) for automated checks completed and manual browser/accessibility/Lighthouse checks still pending human execution after live deployment.

## 17. Implemented vs Planned Status

- **Implemented**: Purple Imperial UI (light/dark), 10-section semantic layout, EN/FR/PT localization, EN/FR CV modal with protected preview, 7 curated public GitHub repos, `LAB-001` active home lab record, 11-domain evidence-based skills matrix, 7-stage timeline, verified certifications & experience, SEO assets (`favicon.svg`, `robots.txt`, `sitemap.xml`, `404.html`, JSON-LD), CSP, safe DOM rendering, Dependabot, and GitHub Actions deployment.
- **Planned / Pending**: Completion of Google Cybersecurity Professional Certificate, publishing sanitized write-ups for `LAB-001`, publishing upcoming cybersecurity/Azure projects listed in `plannedRoadmap`, publishing original technical articles, and capturing real desktop/mobile screenshots after live deployment.

## 18. Screenshots

Real rendered screenshots should be added after deploying to GitHub Pages. See [`docs/screenshots/README.md`](docs/screenshots/README.md).

## 19. Documentation Index & License

- [Certificates Management Guide](docs/certificates-management.md)
- [Security Policy](SECURITY.md)
- [Security Checklist](docs/security/security-checklist.md)
- [System Architecture](docs/architecture/architecture.md)
- [Purple Imperial Design System](docs/design/purple-imperial.md)
- [Validation & Testing Checklist](docs/testing/validation-checklist.md)
- [Public Redesign Prompt Record](docs/prompts/02-portfolio-redesign.md)
- [Screenshots Guide](docs/screenshots/README.md)

All portfolio content and personal branding © Elisângelo Afonseca Freire.
