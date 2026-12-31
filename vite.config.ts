import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const ALLOWED_IMAGE_EXTS: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/**
 * Safely serves and bundles ONLY sanitized public certificate images from
 * `public/certificates/` while keeping `publicDir: 'static'` isolated so
 * workspace-only attachments in `public/assets/aistudio/` never enter `dist/`.
 */
function publicCertificatesPlugin(): Plugin {
  const srcRoot = path.resolve(process.cwd(), 'public', 'certificates');
  const distRoot = path.resolve(process.cwd(), 'dist', 'certificates');

  const copyImagesRecursive = (fromDir: string, toDir: string) => {
    if (!fs.existsSync(fromDir)) return;
    const entries = fs.readdirSync(fromDir, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = path.join(fromDir, entry.name);
      const destPath = path.join(toDir, entry.name);
      if (entry.isDirectory()) {
        copyImagesRecursive(srcPath, destPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ALLOWED_IMAGE_EXTS[ext]) {
          fs.mkdirSync(toDir, { recursive: true });
          fs.copyFileSync(srcPath, destPath);
        }
      }
    }
  };

  return {
    name: 'public-certificates-safe-assets',
    configureServer(server) {
      server.middlewares.use('/certificates', (req, res, next) => {
        const rawPath = (req.url || '').split('?')[0];
        let decoded = '';
        try {
          decoded = decodeURIComponent(rawPath);
        } catch {
          res.statusCode = 400;
          res.end('Bad Request');
          return;
        }
        const resolved = path.resolve(srcRoot, `.${decoded}`);
        if (!resolved.startsWith(srcRoot + path.sep)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        const contentType = ALLOWED_IMAGE_EXTS[ext];
        if (!contentType || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        fs.createReadStream(resolved).pipe(res);
      });
    },
    closeBundle() {
      copyImagesRecursive(srcRoot, distRoot);
    },
  };
}

const disableHmr = process.env.DISABLE_HMR === 'true';

export default defineConfig({
  base: './',
  publicDir: 'static',
  plugins: [publicCertificatesPlugin()],
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    hmr: !disableHmr,
    watch: disableHmr ? null : {},
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
