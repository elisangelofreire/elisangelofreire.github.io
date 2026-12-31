import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import {
  buildCorePageSeoHeadBlock,
  getConfiguredProductionSiteUrl,
} from './scripts/lib/seo-engine.mjs';

const MPA_DIRECTORIES = new Set(['/blog', '/projects', '/labs', '/cv', '/privacy', '/legal']);
const CONTENT_ROUTE_NO_SLASH_REGEX = /^\/(en|fr|pt)\/(blog|projects|labs)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const CORE_HTML_ROUTE_MAP: Record<string, string> = {
  'index.html': 'home',
  'blog/index.html': 'blog',
  'projects/index.html': 'projects',
  'labs/index.html': 'labs',
  'cv/index.html': 'cv',
  'privacy/index.html': 'privacy',
  'legal/index.html': 'legal',
};

/**
 * Synchronizes the `<!-- SEO:START -->...<!-- SEO:END -->` block on the 5 core MPA
 * HTML entry points from the single centralized site URL and Schema.org JSON-LD builder.
 * Eliminates hardcoded domain duplication across root domain and repository subpath builds.
 */
function centralizedSeoHeadPlugin(): Plugin {
  const readPublishedArticles = () => {
    try {
      const manifestPath = path.resolve(process.cwd(), 'src', 'data', 'generated', 'articles-manifest.json');
      if (!fs.existsSync(manifestPath)) return [];
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      return Array.isArray(parsed.articles) ? parsed.articles : [];
    } catch {
      return [];
    }
  };

  return {
    name: 'centralized-seo-head',
    transformIndexHtml(html, ctx) {
      const relFile = path.relative(process.cwd(), ctx.filename).replace(/\\/g, '/');
      const routeKey = CORE_HTML_ROUTE_MAP[relFile];
      if (!routeKey) return html;
      if (!html.includes('<!-- SEO:START -->') || !html.includes('<!-- SEO:END -->')) return html;

      const baseUrl = getConfiguredProductionSiteUrl(process.env);
      const publishedArticles = routeKey === 'blog' ? readPublishedArticles() : [];
      const seoBlock = buildCorePageSeoHeadBlock(routeKey, { baseUrl, publishedArticles });

      return html.replace(
        /<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/,
        `<!-- SEO:START -->\n${seoBlock}\n  <!-- SEO:END -->`
      );
    },
  };
}

/**
 * Discovers generated static HTML pages under `{en,fr,pt}/{blog,projects,labs}/<slug>/index.html`
 * so Vite automatically bundles them alongside the core MPA pages.
 */
function discoverGeneratedContentInputs(): Record<string, string> {
  const inputs: Record<string, string> = {};
  for (const lang of ['en', 'fr', 'pt']) {
    for (const section of ['blog', 'projects', 'labs']) {
      const sectionDir = path.resolve(process.cwd(), lang, section);
      if (!fs.existsSync(sectionDir)) continue;
      for (const entry of fs.readdirSync(sectionDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const htmlPath = path.join(sectionDir, entry.name, 'index.html');
        if (fs.existsSync(htmlPath)) {
          inputs[`${section}-${lang}-${entry.name}`] = htmlPath;
        }
      }
    }
  }
  return inputs;
}

/**
 * Defense-in-depth privacy guard:
 * - Blocks accidental PDF or private workspace asset requests in dev server.
 * - Verifies at build completion that zero `.pdf` files were emitted into `dist/`.
 */
function privacyAssetGuardPlugin(): Plugin {
  const findPdfFiles = (dir: string): string[] => {
    if (!fs.existsSync(dir)) return [];
    const found: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        found.push(...findPdfFiles(full));
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.pdf')) {
        found.push(full);
      }
    }
    return found;
  };

  return {
    name: 'privacy-asset-guard',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawPath = (req.url || '').split('?')[0].toLowerCase();
        if (rawPath.endsWith('.pdf') || rawPath.includes('/assets/aistudio/')) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Forbidden: private assets are not served.');
          return;
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const leakedPdfs = findPdfFiles(distDir);
      if (leakedPdfs.length > 0) {
        throw new Error(`Security build failure: PDF files detected in dist/: ${leakedPdfs.join(', ')}`);
      }
    },
  };
}

/**
 * Mirrors GitHub Pages directory semantics in local Vite dev server by redirecting
 * `/blog`, `/projects`, `/labs`, `/cv` and `/<lang>/blog/<slug>` -> trailing slash
 * so relative `../` and `../../../` asset paths resolve consistently.
 */
function mpaTrailingSlashPlugin(): Plugin {
  return {
    name: 'mpa-trailing-slash-redirect',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) {
          next();
          return;
        }
        const [pathname, query] = req.url.split('?');
        if (MPA_DIRECTORIES.has(pathname) || CONTENT_ROUTE_NO_SLASH_REGEX.test(pathname)) {
          const target = query ? `${pathname}/?${query}` : `${pathname}/`;
          res.statusCode = 301;
          res.setHeader('Location', target);
          res.end();
          return;
        }
        next();
      });
    },
  };
}

/**
 * Preloads the primary Inter Latin variable WOFF2 font in production HTML heads using the
 * exact hashed filename emitted into the bundle and matching relative depth prefix.
 * Preserves `crossorigin` so the preloaded response is reused by `@font-face` with zero
 * duplicate font requests and strict CSP (`font-src 'self'`) compliance.
 */
function interFontPreloadPlugin(): Plugin {
  return {
    name: 'inter-latin-font-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const interLatinAsset = Object.keys(ctx.bundle).find(
          (fileName) => /^assets\/inter-latin-wght-[^/]+\.woff2$/.test(fileName)
        );
        if (!interLatinAsset) return html;

        const relHtml = path.relative(process.cwd(), ctx.filename).replace(/\\/g, '/');
        const depth = Math.max(0, relHtml.split('/').length - 1);
        const prefix = depth === 0 ? './' : '../'.repeat(depth);
        const href = `${prefix}${interLatinAsset}`;

        if (html.includes(`href="${href}"`)) return html;

        return {
          html,
          tags: [
            {
              tag: 'link',
              attrs: {
                rel: 'preload',
                as: 'font',
                type: 'font/woff2',
                href,
                crossorigin: true,
              },
              injectTo: 'head',
            },
          ],
        };
      },
    },
  };
}

const disableHmr = process.env.DISABLE_HMR === 'true';

export default defineConfig({
  base: './',
  publicDir: 'static',
  plugins: [
    centralizedSeoHeadPlugin(),
    privacyAssetGuardPlugin(),
    mpaTrailingSlashPlugin(),
    interFontPreloadPlugin(),
  ],
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    hmr: !disableHmr,
    watch: disableHmr ? null : {},
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'esbuild',
    cssMinify: 'esbuild',
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        blog: path.resolve(process.cwd(), 'blog/index.html'),
        projects: path.resolve(process.cwd(), 'projects/index.html'),
        labs: path.resolve(process.cwd(), 'labs/index.html'),
        cv: path.resolve(process.cwd(), 'cv/index.html'),
        privacy: path.resolve(process.cwd(), 'privacy/index.html'),
        legal: path.resolve(process.cwd(), 'legal/index.html'),
        ...discoverGeneratedContentInputs(),
      },
    },
  },
});
