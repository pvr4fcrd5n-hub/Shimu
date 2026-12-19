/**
 * Installable app + play without a connection.
 *
 * `public/sw.js` keeps every built file, so the game opens offline after the first visit. A new
 * build is picked up without anyone pressing "reload": the new worker installs in the background,
 * and this page restarts on it only at a moment nobody minds — while the splash is still up, or
 * right when the tablet comes back after a long break. (Saving is not our job here: the bridge
 * flushes the save on `pagehide`, which a reload fires.)
 */

import { tab } from './tabOwner';

/** Stamped into index.html by the build; the placeholder itself on the dev server. */
const PAGE_BUILD = document.querySelector<HTMLMetaElement>('meta[name="shimu-build"]')?.content ?? '';

const QUIET_MS = 8000;           // a page this young can restart unseen (splash / first screen)
const AWAY_MS = 20 * 60_000;     // back after this long: a restart is a fresh start anyway
const BACK_MS = 15_000;          // ...and it may happen this long after coming back
const ONCE_MS = 60_000;          // never restart twice within this (belt and braces against a loop)
const RELOAD_KEY = 'shimu-restarted';

export function startOffline(): void {
  // Inside a sandboxed frame (a preview embedded in another page) even reading
  // `navigator.serviceWorker` throws: the game then simply runs as a plain online page.
  let sw: ServiceWorkerContainer;
  try {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker) return;
    sw = navigator.serviceWorker;
  } catch { return; }
  let stale = false;                               // a newer build is active: this page is the old one
  let safeUntil = performance.now() + QUIET_MS;
  let hiddenAt = 0;

  const restart = (): void => {
    if (!stale || performance.now() > safeUntil) return;
    // an older tab of the game never restarts by itself: that would take the game from the tab in use
    if (!tab().mine()) return;
    try {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
      if (Date.now() - last < ONCE_MS) return;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch { /* no session storage: still restart */ }
    location.reload();
  };

  // a worker says its build when it takes over; a different one than ours means we are the old page
  sw.addEventListener('message', e => {
    const d = e.data as { shimu?: string; build?: string } | null;
    if (!d || d.shimu !== 'build' || !d.build || !PAGE_BUILD || d.build === PAGE_BUILD) return;
    stale = true;
    restart();
  });

  const start = (): void => {
    void sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const promote = (): void => { reg.waiting?.postMessage('activate'); };
      // a build that finished downloading during the last visit takes over now
      promote();
      const watch = (w: ServiceWorker | null): void => {
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && performance.now() < safeUntil) promote(); });
      };
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // ask for a new build at every launch (a browser does not always look by itself)
      void reg.update().catch(() => undefined);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
        const away = hiddenAt ? Date.now() - hiddenAt : 0;
        if (away < AWAY_MS) return;
        safeUntil = performance.now() + BACK_MS;
        promote();
        restart();
        void reg.update().catch(() => undefined);
      });
    }).catch(() => undefined);
  };
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });

  // ask the browser not to throw the save away when the device runs low on space
  try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* not supported */ }
}
