import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';

// Static site, relative base so it runs from any sub-path (GitHub Pages, Cloudflare, Claude artifact).
export default defineConfig({
  base: './',
  // Separate dep caches let several dev servers run side by side (SHIMU_VITE_CACHE=node_modules/.vite-x).
  cacheDir: process.env.SHIMU_VITE_CACHE || 'node_modules/.vite',
  plugins: [preact()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  server: { host: '127.0.0.1', strictPort: true },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        gallery: resolve(__dirname, 'gallery.html'),
        uiGallery: resolve(__dirname, 'ui-gallery.html'),
        audioLab: resolve(__dirname, 'audio-lab.html'),
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
