# Security Policy

## Scope

This repository hosts the static professional portfolio, technical blog, cybersecurity laboratory write-ups, and protected Curriculum Vitae website of **Elisângelo Afonseca Freire**. It is built with pure HTML5, CSS3, and modular vanilla JavaScript, compiled into a static bundle (`dist/`) with Vite for deployment to GitHub Pages.

There is **no backend application server, no visitor database, no user authentication system, no tracking/analytics SDK, no third-party form collection service, and no runtime AI/external API integration**.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `main` (v2.x) | Yes |
| Legacy snapshots (< v2.0) | No |

## Security Design Principles

1. **Zero HTML Injection Surface**: All dynamic content rendered from local JSON files uses `document.createElement()` and `textContent`. Neither `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `window.open`, nor `eval` is used. Markdown content is rendered at build time with `markdown-it` (`html: false`, `linkify: false`) and validated against disallowed tags and attributes.
2. **Strict URL Protocol Validation**: Links generated from local JSON/config data are validated via `safeHref()` and `safeHttpsUrl()` (`src/utils/safeDom.js`), rejecting protocol-relative URLs (`//`, `/\`), control characters (`\u0000-\u001F`, `\u007F`), and unsafe schemes (`javascript:`, `data:`, `vbscript:`, `file:`, `blob:`) while preserving legitimate internal navigation, fragments, HTTPS links, and `mailto:` drafts. Covered by automated regression tests (`npm run test:security`).
3. **Strict Content Security Policy (CSP) & Referrer Policy**:
   - All primary and generated HTML pages enforce `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self' mailto:; upgrade-insecure-requests` with **zero `'unsafe-inline'`** in either `script-src` or `style-src`.
   - `static/404.html` enforces exact cryptographic SHA-256 CSP hashes for both its inline theme/path script and its self-contained stylesheet.
   - All pages declare `<meta name="referrer" content="strict-origin-when-cross-origin" />`.
   - Typography (`Inter` and `JetBrains Mono`) is self-hosted locally in WOFF2 format with official SIL Open Font License 1.1 notices (`static/fonts/LICENSE-*.txt`), eliminating third-party font requests on page load.
4. **Zero Runtime Dependencies & Minimal Build Tooling**:
   - **Runtime `dependencies`**: None (`0`).
   - **Build-time `devDependencies` only**: `vite`, `typescript`, `esbuild`, `markdown-it`, `gray-matter`, and `@google/genai` (build-time optional translation engine only; verified absent from `dist/`).
   - Dependency installation is standardized on `npm ci` with a synchronized `package-lock.json` and weekly Dependabot updates for both `npm` and `github-actions`.
5. **Hardened CI/CD Deployment (`.github/workflows/deploy.yml`)**:
   - Top-level `permissions: {}` with job-scoped least-privilege permissions (`build`: read-only `contents: read`, `pages: read`; `deploy`: `pages: write`, `id-token: write`).
   - All GitHub Actions are pinned to verified official 40-character commit SHAs, with `persist-credentials: false` on checkout.
   - Pre-deployment gates run `npm run lint`, `npm run test:security`, `npm run translate:validate`, `npm run build` (`CONTENT_TRANSLATION_ENABLED=false`), `npm run seo:validate`, and an explicit `.pdf` exclusion check in `dist/`.
6. **Build-Time Translation Privacy & Endpoint Controls**:
   - Automatic translation is **disabled by default** (`CONTENT_TRANSLATION_ENABLED=false`), making zero external network requests during normal builds.
   - Credentials are never read from `VITE_*` variables and never bundled into `dist/`.
   - External translation endpoints are restricted to approved HTTPS provider hosts (`validateTranslationEndpoint`), rejecting HTTP, loopback, RFC 1918 private networks, and cloud metadata IPs.
   - Drafts, private items, `translate: false` files, and secret-bearing files are skipped automatically, and non-sensitive privacy warnings alert operators before outbound translation while preserving manual review locks and caching.
7. **Privacy, Metadata Hygiene & Private Asset Isolation**:
   - Personal telephone numbers, residential street addresses, and date of birth are strictly omitted from source code, JSON data, structured data (JSON-LD), and CV web previews.
   - Public images (`static/profile-photo.jpg`, `static/og-default.png`) are stripped of EXIF, GPS, XMP, and timestamp metadata.
   - Vite's `publicDir` is isolated to `static/`, `privacyAssetGuardPlugin` blocks `.pdf` serving in dev and fails builds if any `.pdf` appears in `dist/`, and `.gitignore` excludes `*.pdf` and `public/assets/aistudio/`.
   - All external links opening in a new tab include `rel="noopener noreferrer"`.

## Safe Relocation of Local Private CV Documents

Private CV PDFs stored locally under `public/assets/aistudio/` are excluded from builds and ignored by `.gitignore`, but should be relocated completely outside the repository working tree before public Git publication:

1. **Verify independent backup first**: Copy the private PDF files to your encrypted personal storage or private cloud drive and confirm both files open cleanly and match checksums (`sha256sum`).
2. **Confirm Git tracking status** (on your local Git clone):
   ```bash
   git status --ignored
   git log --all --stat -- '*.pdf' 'public/assets/aistudio/*'
   ```
   Ensure zero PDF files appear in tracked commits or Git history before pushing publicly.
3. **Relocate outside the repository**: Once your backup is verified, move the files out of the project directory (for example, to `~/Documents/Private-CV/`), keeping `.gitignore` and `privacyAssetGuardPlugin` active as permanent safeguards.

## External Certificate Sharing Best Practices

Certifications are presented as compact text-based cards with verified external links—certificate images and PDFs are **not** embedded or hosted inside this repository. When adding external `certificateUrl` links in `src/data/certifications.json`:

1. **Prefer official verification portals**: Link directly to official issuer verification URLs (e.g., Credly, Microsoft Learn, Cisco NetAcad, ANSSI, Coursera) whenever available.
2. **Redact personal data on self-hosted cloud copies**: Before sharing a certificate via Google Drive, OneDrive, or pCloud, export a redacted copy that removes residential addresses, telephone numbers, national/student ID numbers, or date of birth.
3. **Scrub document metadata**: Strip PDF author names, local workstation paths, and creation metadata before uploading.
4. **Use single-file read-only links only**: Share individual files with "Anyone with the link: Viewer" permissions—never share parent folders or grant edit/comment rights.
5. **Require strict HTTPS**: All external certificate links are validated via `safeHttpsUrl()` and must use `https://`.
6. **Review periodically**: Audit active external links periodically and revoke any link that is no longer needed.

## Reporting a Vulnerability or Privacy Concern

If you discover a security issue, broken CSP directive, dependency vulnerability, or unintended personal data exposure in this repository:

- **Contact**: `elisfreire1@gmail.com`
- **Subject**: `[Security] Portfolio Repository Disclosure`
- **Expected response**: Acknowledgment within 5 business days and remediation prioritized promptly.

Please do not disclose sensitive personal data or active exploit details publicly in GitHub Issues prior to coordination.
