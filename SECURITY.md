# Security Policy

## Scope

This repository hosts the static portfolio and Curriculum Vitae website of **Elisângelo Afonseca Freire**. It is built with pure HTML5, CSS3, and modular vanilla JavaScript, compiled into a static bundle (`dist/`) with Vite for deployment to GitHub Pages.

There is **no backend server, no database, no user authentication system, no third-party form collection service, and no runtime AI/external API integration**.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `main` (v2.x) | Yes |
| Legacy snapshots (< v2.0) | No |

## Security Design Principles

1. **Zero HTML Injection Surface**: All dynamic content rendered from local JSON files uses `document.createElement()` and `textContent`. Neither `innerHTML`, `outerHTML`, `insertAdjacentHTML`, nor `eval` is used.
2. **Strict URL Protocol Validation**: External links generated from JSON data are validated via `safeHref()` (`src/utils/safeDom.js`), allowing only `https:`, `http:`, `mailto:`, `#`, `./`, and `/` paths while blocking `javascript:` and `data:` schemes.
3. **Content Security Policy (CSP)**: `index.html` declares a strict CSP (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self' mailto:`).
4. **Minimal Dependency Footprint**: Unused runtime frameworks, server packages, and AI SDKs were removed. Only minimal build-time devDependencies (`vite`, `typescript`, `esbuild`) remain.
5. **Privacy & Artifact Isolation**:
   - Personal phone numbers, home street addresses, and date of birth are strictly omitted from source code, JSON data, structured data (JSON-LD), and CV web previews.
   - Vite's `publicDir` is isolated to `static/` so raw uploaded workspace attachments (such as unredacted PDF files in `public/assets/aistudio/`) are never copied into `dist/`.
   - The GitHub Actions deployment workflow (`deploy.yml`) enforces least-privilege permissions and fails the build if any `.pdf` file is accidentally present in `dist/`.
6. **External Link Hygiene**: All external links opening in a new tab include `rel="noopener noreferrer"`.

## Reporting a Vulnerability or Privacy Concern

If you discover a security issue, broken CSP directive, dependency vulnerability, or unintended personal data exposure in this repository:

- **Contact**: `elisfreire1@gmail.com`
- **Subject**: `[Security] Portfolio Repository Disclosure`
- **Expected response**: Acknowledgment within 5 business days and remediation prioritized promptly.

Please do not disclose sensitive personal data or active exploit details publicly in GitHub Issues prior to coordination.
