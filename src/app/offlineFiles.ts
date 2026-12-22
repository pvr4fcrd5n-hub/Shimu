/**
 * Which files of the build the service worker keeps for playing offline (used by vite.config.ts). The
 * recorded voices and the natural voice are not there: they have caches of their own, so an update never
 * downloads them again.
 */
export const keptOffline = (file: string): boolean =>
  !(file === 'sw.js' || file === 'asset-list.json' || file.startsWith('voces/') || file.startsWith('voz/') || file.endsWith('.html') || file.endsWith('.map') || /(^|\/)[_.]/.test(file));
