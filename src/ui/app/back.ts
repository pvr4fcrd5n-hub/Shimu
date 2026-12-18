/**
 * Android back for a screen that wants a say before the shell closes it: a running lesson asks
 * first, the casita says ¡Listo! and then leaves behind its clouds.
 *
 * The shell (Root) listens to `popstate` on window. A listener that a screen adds when it opens
 * would run after the shell's one, which has closed the screen by then. So this module adds one
 * listener when it loads (Root imports it, so that is before the shell mounts) and hands each back
 * step to the hooks of the open screens, newest first.
 */
type BackHook = () => boolean;

const hooks: BackHook[] = [];

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', e => {
    for (let i = hooks.length - 1; i >= 0; i--) {
      if (!hooks[i]!()) continue;
      e.stopImmediatePropagation(); // the shell would close the screen at once
      try { history.pushState({ shimu: true }, ''); } catch { /* sandboxed */ } // the guard entry stays
      return;
    }
  }, true);
}

/** `hook` answers true when it took the back step itself. Returns the function that removes it. */
export function onBack(hook: BackHook): () => void {
  hooks.push(hook);
  return () => { const i = hooks.indexOf(hook); if (i >= 0) hooks.splice(i, 1); };
}
