/**
 * App root: the HUD while exploring, the stack of open screens inside their layout frames,
 * celebration moments, the travel curtain, toasts and effects.
 *
 * Layout contract (screens rely on it): the frame gives the screen a box and the screen fills it,
 * normally with a kit <Panel title onClose …>.
 *   full   the whole viewport, opaque backdrop
 *   sheet  bottom 56% of the screen in portrait, a 440 px panel on the right in landscape; world visible
 *   modal  centred card (max 560 px) over a scrim
 *   bare   the whole viewport, transparent, taps pass through to nothing (the screen draws itself)
 *
 * Shell behaviour on top of the contract:
 *   - frames enter and leave with motion (the leaving frame stays mounted for its exit animation);
 *   - a modal keeps the screen right under it visible (dimmed) so it reads as "on top of" it;
 *   - tapping a modal's scrim closes it; Escape and the Android back button close the top screen
 *     (or dismiss the current moment, or a kit sheet inside the screen) — never the root title or
 *     the very first creator, so a kid can never back out of the game by accident.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useReducer, useRef } from 'preact/hooks';
import { FxHost, ToastHost, cx } from '../kit';
import { useApp, useSave, useUi, type App } from './context';
import { screenDef } from './screens';
import type { ScreenEntry } from './uiState';
import { Hud } from '../hud/Hud';
import { MomentHost } from '../hud/Moments';
import { Curtain } from '../hud/Curtain';
import { GameToasts } from '../hud/GameToasts';
import './root.css';

const EXIT_MS = 260;

interface Rendered { entry: ScreenEntry; leaving: boolean; since: number }

/** Keeps closed screens mounted for EXIT_MS so they can animate out, in their stack position. */
function useFrames(stack: ScreenEntry[]): Rendered[] {
  const list = useRef<Rendered[]>(stack.map(entry => ({ entry, leaving: false, since: 0 })));
  const seen = useRef(stack);
  const [, force] = useReducer((n: number) => n + 1, 0);
  if (seen.current !== stack) {
    const prev = list.current;
    const live = new Set(stack.map(e => e.key));
    const prevTop = [...prev].reverse().find(r => !r.leaving)?.entry.key;
    const next: Rendered[] = stack.map(entry => ({ entry, leaving: false, since: 0 }));
    const now = performance.now();
    prev.forEach((r, i) => {
      if (live.has(r.entry.key)) return;
      // only the screen that was on top (or one already leaving) is worth animating out
      if (!r.leaving && r.entry.key !== prevTop) return;
      next.splice(Math.min(i, next.length), 0, r.leaving ? r : { entry: r.entry, leaving: true, since: now });
    });
    list.current = next;
    seen.current = stack;
  }
  const hasLeaving = list.current.some(r => r.leaving);
  useEffect(() => {
    if (!hasLeaving) return;
    const t = setTimeout(() => {
      const now = performance.now();
      list.current = list.current.filter(r => !r.leaving || now - r.since < EXIT_MS - 10);
      force(0);
    }, EXIT_MS);
    return () => clearTimeout(t);
  }, [list.current]);
  return list.current;
}

/** Screens that must not be closed by back/Escape: the launch picker and the very first creator. */
function closable(app: App, entry: ScreenEntry | null): boolean {
  if (!entry) return false;
  const save = app.game.store.get();
  if (entry.id === 'title' && !save.activeProfile) return false;
  if (entry.id === 'creator' && save.order.length === 0) return false;
  return true;
}

function handleBack(app: App): void {
  if (document.querySelector('.k-sheet-root')) {
    // a kit sheet / confirm inside the screen: let the kit close it (it listens for Escape)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return;
  }
  if (app.ui.get().moments.length) { app.ui.nextMoment(); return; }
  const top = app.ui.top();
  if (closable(app, top)) app.ui.close();
}

function useBackKeys(app: App): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('.k-sheet-root')) return; // the kit handles its own sheets
      if (app.ui.get().moments.length) { app.ui.nextMoment(); return; }
      const top = app.ui.top();
      if (closable(app, top)) { e.preventDefault(); app.ui.close(); }
    };
    // Android back: keep one guard entry in the history and turn "back" into "close the top".
    const guard = (): void => { try { history.pushState({ shimu: true }, ''); } catch { /* sandboxed */ } };
    const onPop = (): void => { handleBack(app); guard(); };
    guard();
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); };
  }, [app]);
}

function Frame({ r, top, under }: { r: Rendered; top: boolean; under: boolean }) {
  const app = useApp();
  const { entry, leaving } = r;
  const def = screenDef(entry.id);
  if (!def) return null;
  const C = def.component as (p: { props: unknown; close(): void }) => ComponentChildren;
  const close = (): void => { if (app.ui.top()?.key === entry.key) app.ui.close(); };
  return (
    <div
      class={cx('app-frame', `app-frame--${def.layout}`, top && 'is-top', under && 'is-under', leaving && 'is-leaving')}
      data-screen={entry.id}
      aria-hidden={!top}
      inert={!top || undefined}
    >
      {def.layout === 'modal' && <div class="app-frame__scrim" onClick={top ? close : undefined} />}
      <div class="app-frame__box"><C props={entry.props} close={close} /></div>
    </div>
  );
}

export function Root() {
  const app = useApp();
  const stack = useUi(s => s.stack);
  const ready = useUi(s => s.worldReady);
  const hasProfile = useSave(save => !!save.activeProfile && !!save.profiles[save.activeProfile]);
  const reduced = useSave(save => save.settings.reducedMotion);
  const frames = useFrames(stack);
  useBackKeys(app);

  // The bridge picks the world mode from the top screen's definition. If the 3D world finished
  // mounting before the screen modules loaded, it chose a mode without them (e.g. the first
  // creator showed the island instead of the studio). Root renders after the screens are loaded:
  // nudge the bridge once (it re-syncs the mode and insets on resize).
  useEffect(() => { window.dispatchEvent(new Event('resize')); }, []);

  // the in-game "Menos movimiento" switch (otherwise the kit follows the OS setting)
  useEffect(() => {
    const root = document.documentElement;
    if (reduced) root.dataset.motion = 'reduced';
    else delete root.dataset.motion;
  }, [reduced]);

  const liveIdx = frames.map((r, i) => (r.leaving ? -1 : i)).filter(i => i >= 0);
  const topIdx = liveIdx[liveIdx.length - 1] ?? -1;
  const topDef = topIdx >= 0 ? screenDef(frames[topIdx].entry.id) : undefined;
  const underIdx = topDef?.layout === 'modal' ? liveIdx[liveIdx.length - 2] ?? -1 : -1;

  return (
    <div class="app-root">
      {stack.length === 0 && ready && hasProfile && <Hud />}
      {frames.map((r, i) => <Frame key={r.entry.key} r={r} top={i === topIdx} under={i === underIdx} />)}
      <MomentHost />
      <Curtain />
      <GameToasts />
      <ToastHost position="top" />
      <FxHost />
    </div>
  );
}
