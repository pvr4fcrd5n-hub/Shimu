/**
 * Which files of the build the service worker keeps for playing offline (used by vite.config.ts). The
 * recorded voices are not there: they have a cache of their own, so an update never downloads them again.
 */
export const keptOffline = (file: string): boolean =>
  !(file === 'sw.js' || file === 'asset-list.json' || file.startsWith('voces/') || file.endsWith('.html') || file.endsWith('.map') || /(^|\/)[_.]/.test(file));
