# Validation & Testing Checklist

This checklist separates automated checks run during development from manual human verification required after publishing to GitHub Pages.

## Automated Checks (Build & Static Analysis)

- [x] `npm run lint` (`tsc --noEmit`) completes with zero errors
- [x] `npm run build` (`vite build`) produces clean `./dist` bundle with relative paths (`./`)
- [x] Static assets present in `dist/`: `favicon.svg`, `profile-photo.jpg`, `robots.txt`, `sitemap.xml`, `404.html`
- [x] Zero `.pdf` files or `aistudio` folders present inside `dist/`
- [x] Zero `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `eval` occurrences in `src/`
- [x] Zero personal phone number or date of birth occurrences in `index.html`, `src/`, or `dist/`

## Manual Functional Verification (Pending Human Review)

- [ ] Test all 3 languages (`?lang=en`, `?lang=fr`, `?lang=pt`) and confirm `localStorage` persistence across reloads without auto-redirecting browser locale
- [ ] Test light and dark theme toggle across all 10 sections and all 4 modals (Case Study, Article Reader, CV, Share)
- [ ] Verify portfolio category tabs, facet filters (technology, type, status, year), sorting, and reset button
- [ ] Open every Project Case Study modal and verify external GitHub links and close buttons (`X`, backdrop click, `Escape`)
- [ ] Open CV modal on EN, FR, and PT site views: verify auto-selected CV language, manual EN/FR CV switch, protected print block, and email/copy request actions
- [ ] Test Contact form validation errors, `mailto:` link generation, copy email, and copy draft buttons
- [ ] Test responsive layouts at `1440px`, `1024px`, `768px`, and `375px` viewports (including mobile drawer open/close)

## Accessibility, SEO & Live Deployment Checks (Pending Post-Deploy)

- [ ] Keyboard-only navigation through skip link, sidebar, filters, modals, and forms
- [ ] Color contrast audit (WCAG AA) in both light and dark modes
- [ ] Run real Google Lighthouse audit on the deployed GitHub Pages URL (do not claim scores prior to running)
- [ ] Verify `404.html`, `robots.txt`, `sitemap.xml`, `favicon.svg`, and Open Graph tags on live GitHub Pages
