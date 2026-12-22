import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { keptOffline } from './src/app/offlineFiles.ts';

/**
 * After a build: write `asset-list.json` (every file the service worker keeps for offline play) and
 * stamp a build id — a hash of all of them — into `sw.js` and `index.html`. A new build therefore
 * means a new service worker, which is how tablets pick up an update (see src/app/offline.ts).
 *
 * The recorded voices (`voces/`) and the natural voice (`voz/`) stay out of the list and of the build id: they
 * have caches of their own, and an update never downloads them again (docs/VOICES.md).
 */
function offlineList(): Plugin {
  return {
    name: 'shimu-offline-list',
    apply: 'build',
    closeBundle() {
      const out = resolve(__dirname, 'dist');
      const files: string[] = [];
      const walk = (dir: string, rel: string): void => {
        for (const name of readdirSync(dir).sort()) {
          const path = join(dir, name);
          const r = rel ? `${rel}/${name}` : name;
          if (statSync(path).isDirectory()) walk(path, r);
          else files.push(r);
        }
      };
      walk(out, '');
      const list = files.filter(keptOffline);
      const hash = createHash('sha256');
      for (const f of [...list, 'index.html', 'sw.js']) { hash.update(f); hash.update(readFileSync(join(out, f))); }
      const build = hash.digest('hex').slice(0, 12);
      writeFileSync(join(out, 'asset-list.json'), JSON.stringify({ build, files: list }));
      for (const f of ['sw.js', 'index.html']) {
        const path = join(out, f);
        writeFileSync(path, readFileSync(path, 'utf8').replaceAll('__SHIMU_BUILD__', build));
      }
    },
  };
}

// Static site, relative base so it runs from any sub-path (GitHub Pages, Cloudflare, Claude artifact).
export default defineConfig({
  base: './',
  // Separate dep caches let several dev servers run side by side (SHIMU_VITE_CACHE=node_modules/.vite-x).
  cacheDir: process.env.SHIMU_VITE_CACHE || 'node_modules/.vite',
  plugins: [preact(), offlineList()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  // SHIMU_NO_HMR=1: an open page is never reloaded when files change (steady screenshots while
  // other people are editing); a new page load still gets the new code.
  server: { host: '127.0.0.1', strictPort: true, hmr: process.env.SHIMU_NO_HMR ? false : undefined },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      // The look-dev pages (gallery, ui-gallery, audio-lab) are dev tools: they are always there on
      // the dev server and only ship in a build when SHIMU_DEV_PAGES=1.
      input: process.env.SHIMU_DEV_PAGES
        ? {
            main: resolve(__dirname, 'index.html'),
            gallery: resolve(__dirname, 'gallery.html'),
            uiGallery: resolve(__dirname, 'ui-gallery.html'),
            audioLab: resolve(__dirname, 'audio-lab.html'),
          }
        : { main: resolve(__dirname, 'index.html') },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
