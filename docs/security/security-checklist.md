# Security Checklist

This checklist tracks defensive application security and privacy controls implemented for the static portfolio website.

## Client-Side Code Safety

- [x] Zero `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `document.write` usage in `src/`
- [x] Zero `eval()`, `new Function()`, or dynamic inline event handlers (`onclick=`)
- [x] Strict URL protocol validation (`safeHref`) allowing only `https:`, `http:`, `mailto:`, `#`, `./`, and `/`
- [x] All `target="_blank"` external links include `rel="noopener noreferrer"`
- [x] Strict Content Security Policy declared in `index.html` (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self' mailto:`)
- [x] Zero runtime AI SDKs, zero backend APIs, zero third-party analytics or tracking scripts

## Privacy & Data Minimization

- [x] Personal phone number strictly omitted across source code, JSON data, HTML, and JSON-LD
- [x] Date of birth strictly omitted across source code, JSON data, HTML, and JSON-LD
- [x] Vite `publicDir` isolated to `static/` so raw uploaded CV PDFs under `public/assets/aistudio/` are excluded from `dist/`
- [x] `.gitignore` excludes `.aistudio/`, `assets/.aistudio/`, `public/assets/aistudio/`, and `.env*`
- [x] Protected CV preview disables browser print shortcuts (`Ctrl/Cmd+P`) and `@media print` output, routing official PDF requests through explicit authorization
- [x] No private home-lab IPs, credentials, hostnames, or raw sensitive logs published in `src/data/labs.json`

## Supply Chain & Deployment Hardening

- [x] Unused runtime dependencies (`@google/genai`, `react`, `react-dom`, `express`, `dotenv`, `motion`, `lucide-react`, Tailwind toolchain, `tsx`) removed from `package.json`
- [x] GitHub Actions workflow (`.github/workflows/deploy.yml`) uses least-privilege permissions (`contents: read`, `pages: write`, `id-token: write`)
- [x] Deployment workflow uploads only `./dist` and aborts if any `.pdf` file is detected in `dist/`
- [x] Weekly dependency & workflow updates configured in `.github/dependabot.yml`
- [ ] Verify HTTP response headers and HTTPS enforcement on the live GitHub Pages URL (manual post-deployment check)
- [ ] Run `npm audit` after refreshing `package-lock.json` on the target GitHub repository (manual check)
