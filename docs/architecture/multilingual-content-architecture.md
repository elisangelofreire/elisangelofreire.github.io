# Multilingual Content & Static Publishing Architecture

**Status:** Phase 1 Architecture Prepared (Translation Engine Deferred to Phase 3 — No Paid APIs Active)  
**Supported Languages:** English (`en`), French (`fr`), European Portuguese (`pt` / `pt-PT`)

---

## 1. Design Goals
1. **Preserve the existing homepage (`/`)** and its Imperial Purple (`#2E1065`) & Antique Gold (`#B8860B`) visual identity, zero runtime frameworks, and GitHub Pages static deployment.
2. **Author once in any of the three languages** (`en`, `fr`, or `pt-PT`) using standard Markdown + YAML frontmatter.
3. **Generate the two missing translations automatically before the static build** (Phase 3), emitting independent, crawlable static HTML pages under `/en/`, `/fr/`, and `/pt/`.
4. **Guarantee technical fidelity**: never corrupt code blocks, CLI commands, log snippets, URLs, file paths, or cybersecurity terminology.
5. **Keep humans in control**: allow manual review and edits without ever overwriting approved translations.
6. **Enforce strict security & cost control**: build-time credentials only (GitHub Actions Secrets or local `.env`), zero API keys in frontend bundles, zero translation of private drafts or sensitive data, SHA-256 content-hash caching, graceful fallback to source language on failure, and **no paid API activation without explicit user approval**.

---

## 2. Canonical URL & Directory Topology

### Source Content Layout
```text
content/
  articles/
    _template.md
    <article-slug>/
      source.md          # Author-written Markdown in EN, FR, or PT-PT (`sourceLang`)
      en.md              # Optional human-reviewed / manually corrected override (locked)
      fr.md              # Optional human-reviewed / manually corrected override (locked)
      pt.md              # Optional human-reviewed / manually corrected override (locked)
```

### Build-Time Translation Cache (Gitignored)
```text
.cache/
  translations/
    manifest.json        # Maps articleId + targetLang -> { sourceHash, updatedAt, status, approved, provider }
    <article-slug>/
      <lang>.md          # Cached generated Markdown (regenerated ONLY when sourceHash changes & not approved)
```

### Generated Static Site Output (`dist/` — GitHub Pages Native MPA)
```text
dist/
  index.html                     # Preserved flagship portfolio homepage
  en/
    index.html                   # Localized English hub / redirect-free landing
    blog/index.html              # English Blog index
    blog/<slug>/index.html       # English standalone article page
    projects/index.html          # English Projects directory
    labs/index.html              # English Cybersecurity Labs directory
    cv/index.html                # English Protected CV page
  fr/
    index.html
    blog/index.html
    blog/<slug>/index.html       # French standalone article page
    projects/index.html
    labs/index.html
    cv/index.html
  pt/
    index.html
    blog/index.html
    blog/<slug>/index.html       # European Portuguese (pt-PT) standalone article page
    projects/index.html
    labs/index.html
    cv/index.html
  sitemap.xml                    # Auto-generated with xhtml:link hreflang alternates
  rss-en.xml / rss-fr.xml / rss-pt.xml
  404.html
```

---

## 3. Translation & Caching Pipeline (Planned for Phase 3)

```text
[content/articles/<slug>/source.md]
        │
        ▼
1. Security & Eligibility Gate (src/config/content-schema.js)
   - Must have status: "published"
   - Must have visibility: "public"
   - Must NOT have translate: false or containsSensitiveData: true
   - Private/draft files are skipped completely before any API check
        │
        ▼
2. Source Hash & Lock Check
   - Compute SHA-256 of normalized frontmatter translatable fields + Markdown body
   - Derive the 2 missing target languages via getMissingTargetLanguages(sourceLang)
   - For each targetLang:
       a) If manual override file `<slug>/<targetLang>.md` exists -> USE LOCKED FILE (never overwrite)
       b) If `targetLang` is in `approvedTranslations` -> USE LOCKED CACHE/FILE (never overwrite)
       c) If `.cache/translations/manifest.json` has matching `sourceHash` -> CACHE HIT (skip API)
       d) Otherwise -> Mark for translation
        │
        ▼
3. Protected-Token Masking (Pre-Translation)
   - Extract and replace with immutable tokens (`__CODE_BLOCK_0__`, `__INLINE_CODE_1__`, `__URL_2__`, `__PATH_3__`)
   - Preserve fenced code blocks, inline code, commands, log excerpts, filenames, URLs
   - Inject European Portuguese (`pt-PT`) style instruction and cybersecurity glossary (SOC, SIEM, Wazuh, auditd, MITRE ATT&CK, Azure Entra ID, etc.)
        │
        ▼
4. Build-Time AI Translation (Node.js only — Phase 3, after explicit API approval)
   - Reads credentials exclusively from `process.env` (GitHub Actions Secrets / local `.env`)
   - Never bundled into Vite client output (`dist/assets/*.js`)
   - On network/API/quota failure or disabled flag -> FALLBACK cleanly to source language with `translationState: "fallback"`
        │
        ▼
5. Structural Verification & Unmasking
   - Verify every placeholder token is present and intact
   - Verify Markdown heading hierarchy (`h2`/`h3`), list counts, and code fences match source
   - If verification fails -> reject corrupted output and fall back safely to source language
        │
        ▼
6. Static HTML & SEO Generation
   - Compile Markdown with `html: false` + strict URL protocol whitelist
   - Emit `/en/blog/<slug>/index.html`, `/fr/blog/<slug>/index.html`, `/pt/blog/<slug>/index.html`
   - Inject localized `<html lang>`, `<title>`, `<meta description>`, OpenGraph/Twitter tags, `canonical`, reciprocal `hreflang` (`en`, `fr`, `pt-PT`, `x-default`), `BlogPosting` & `BreadcrumbList` JSON-LD
   - Emit `src/data/generated/articles-manifest.json` and localized `dist/sitemap.xml`
```

---

## 4. Localized SEO Contract
Implemented via pure helpers already available in `src/config/site.config.js` and `src/config/content-schema.js`:
* `<html lang="en">`, `<html lang="fr">`, `<html lang="pt-PT">`
* Self-referencing `<link rel="canonical" href="https://elisangelofreire.github.io/<lang>/blog/<slug>/">`
* Reciprocal `<link rel="alternate" hreflang="en|fr|pt-PT|x-default" ...>` tags on every localized page
* `sitemap.xml` entries with `<xhtml:link rel="alternate" hreflang="...">` clusters for every published article and standalone page
* Fallback transparency: if a localized page falls back to the source language due to a disabled or failed translation, the page displays a clear localized notice (`pages.translation.fallbackNotice`) and emits honest language metadata rather than claiming a translated text.

---

## 5. Security & Secret Handling Policy
* **Zero client-side secrets**: Translation variables must **never** use the `VITE_` prefix and must **never** be referenced inside `src/` browser code.
* **CI/CD credentials**: In Phase 3, credentials live strictly in GitHub Repository Secrets (injected only into the build-time pre-generation step in `.github/workflows/deploy.yml`) or a gitignored local `.env` file.
* **Zero paid API activation without explicit approval**: `CONTENT_TRANSLATION_ENABLED` defaults to `false` and `SITE_CONFIG.multilingualContent.translationEngineEnabled` remains `false` until explicitly approved and enabled in Phase 3.
* **Draft & sensitive-data barrier**: Drafts, private folders, and `containsSensitiveData: true` files are blocked before any translation provider is invoked.

---

## 6. Phased Delivery Status
* **Phase 1 (Completed)**: Shared frontend modules (`src/shared/{theme,i18n,modal,shell}.js`), `/en/`/`/fr/`/`/pt/` route & hreflang helpers (`src/config/site.config.js`), multilingual content contract (`src/config/content-schema.js`), i18n keys (`src/i18n/{en,fr,pt}.json`), Markdown article template (`content/articles/_template.md`), `.env.example`, and `.gitignore`.
* **Phase 2 (Next)**: Multi-page Vite configuration (`vite.config.ts`) + standalone top-level pages (`/en/`, `/fr/`, `/pt/` for Blog, Projects, Labs, CV) + nested-route `404.html` fix.
* **Phase 3 (After explicit provider/API approval)**: Build-time Markdown compiler + AI translation engine with placeholder masking, SHA-256 cache, manual-review locking, fallback handling, and automated localized `sitemap.xml` / RSS generation.
* **Phase 4**: CI/CD workflow updates, security/CSP verification, and end-to-end multilingual SEO validation.
