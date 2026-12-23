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
 *     (or dismiss the current moment, a kit sheet inside the screen, or Lumi's welcome) — never the
 *     root title or the very first creator, so a kid can never back out of the game by accident;
 *   - toasts are placed where they cover no header, tabs or main button (useToastAnchor).
 */
import './back'; // first: its Android-back listener must be added before the shell's own
import type { ComponentChildren } from 'preact';
import { useEffect, useReducer, useRef } from 'preact/hooks';
import { FxHost, ToastHost, cx } from '../kit';
import { useApp, useSave, useUi, type App } from './context';
import { screenDef } from './screens';
import type { ScreenEntry } from './uiState';
import { Hud } from '../hud/Hud';
import { MomentHost, dismissMoment, isMomentShowing, useMomentShowing } from '../hud/Moments';
import { Curtain } from '../hud/Curtain';
import { GameToasts } from '../hud/GameToasts';
import { CloudShell } from '../cloud/CloudShell';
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
  if (entry.id === 'creator' && save.order.length === 0 && !app.ui.get().stack.some(e => e.id === 'title')) return false;
  return true;
}

/** A kit sheet / confirm / coachmark or Lumi's welcome is open: it closes itself on Escape. */
function overlayOpen(): boolean {
  return !!document.querySelector('.k-sheet-root, .k-coach-root, .h-welcome');
}

/**
 * One step "back": the celebration card on screen, else the top screen (if it may close).
 * Overlays are left to their own Escape listener. Returns true when something was closed.
 */
function backStep(app: App): boolean {
  if (isMomentShowing()) { dismissMoment(app); return true; }
  if (overlayOpen()) return false;
  const top = app.ui.top();
  if (closable(app, top)) { app.ui.close(); return true; }
  return false;
}

function useBackKeys(app: App): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !e.isTrusted) return;
      if (backStep(app)) e.preventDefault();
    };
    // Android back: keep one guard entry in the history and turn "back" into "close the top".
    // The app is never left: every "back" pushes the guard again.
    const guard = (): void => { try { history.pushState({ shimu: true }, ''); } catch { /* sandboxed */ } };
    const onPop = (): void => {
      if (!isMomentShowing() && overlayOpen()) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      else backStep(app);
      guard();
    };
    guard();
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); };
  }, [app]);
}

/**
 * Where light toasts appear (sets `--toast-top`, `--toast-bottom`, `--toast-left`, `--toast-w` on the
 * root; the kit ToastHost reads them). They never cover what the kid needs right now:
 *   island         under the HUD's top row (the wallet chips the rewards fly into)
 *   moment         at the very top, over the dimmed world
 *   full screen    near the bottom, just above the panel footer (its main button): never over the
 *                  header, the tabs or the first button
 *   sheet          in the free world area (above it in portrait, left of it in landscape)
 *   modal          above the card when there is room, else under it, else above its footer
 *   bare           under the screen's own top bar
 */
type ToastSpot = { top?: string; bottom?: string; left?: string; w?: string };

function toastSpot(app: App): ToastSpot {
  const vh = window.innerHeight, vw = window.innerWidth;
  const TOAST = 64; // one toast and its gap
  if (isMomentShowing()) return { top: 'calc(var(--safe-t) + 8px)' };
  // a dialog or bottom sheet is over everything and its buttons are at its bottom edge: toasts sit
  // just above it, or under its title when it reaches the top of the page
  // (offsetTop is its resting place inside the fixed root: the rise animation only transforms it)
  const sheet = document.querySelector<HTMLElement>('.k-sheet-root.is-in .k-sheet');
  if (sheet && sheet.offsetHeight) {
    const sheetTop = sheet.offsetTop;
    if (sheetTop >= TOAST + 16) return { bottom: `${Math.round(vh - sheetTop + 8)}px` };
    const head = sheet.querySelector<HTMLElement>('.k-sheet__head');
    return { top: `${Math.round(sheetTop + (head ? head.offsetTop + head.offsetHeight : 0) + 8)}px` };
  }
  const top = app.ui.top();
  if (!top) {
    const hud = document.querySelector('.k-hudlayer__top')?.getBoundingClientRect();
    return hud && hud.height ? { top: `${Math.round(hud.bottom + 10)}px` } : {};
  }
  const layout = screenDef(top.id)?.layout ?? 'full';
  const box = document.querySelector('.app-frame.is-top .app-frame__box')?.getBoundingClientRect();
  const foot = document.querySelector('.app-frame.is-top .k-panel__foot')?.getBoundingClientRect();
  const aboveFoot = (): ToastSpot => (foot && foot.height
    ? { bottom: `${Math.round(vh - foot.top + 12)}px` }
    : { bottom: `calc(${Math.round(vh - (box ? box.bottom : vh))}px + var(--safe-b) + 22px)` });
  if (!box || !box.height) return { top: 'calc(var(--edge-t) + 76px)' };
  // a screen whose big button lives at the bottom of a busy page (a lesson) asks for toasts under its header
  const under = document.querySelector('.app-frame.is-top [data-toast-under]')?.getBoundingClientRect();
  if (under && under.height) return { top: `${Math.round(under.bottom + 8)}px` };
  // …and a screen with controls all round its picture (the camera) asks for them on the picture
  const over = document.querySelector('.app-frame.is-top [data-toast-in]')?.getBoundingClientRect();
  if (over && over.height) return { top: `${Math.round(over.top + 12)}px`, left: `${Math.round(over.left + over.width / 2)}px`, w: `${Math.round(Math.min(440, over.width - 20))}px` };
  switch (layout) {
    case 'full':
      return aboveFoot();
    case 'sheet':
      if (box.left > 200) {
        // landscape side panel: centred in the free world area on its left
        return { top: 'calc(var(--edge-t) + 4px)', left: `${Math.round(box.left / 2)}px`, w: `${Math.round(Math.min(440, box.left - 32))}px` };
      }
      return box.top >= TOAST + 16 ? { top: 'calc(var(--edge-t) + 4px)' } : aboveFoot();
    case 'modal':
      if (box.top >= TOAST + 12) return { bottom: `${Math.round(vh - box.top + 8)}px` };
      if (vh - box.bottom >= TOAST + 12) return { top: `${Math.round(box.bottom + 8)}px` };
      return aboveFoot();
    case 'bare':
    default:
      return { top: vw >= 700 ? 'calc(var(--edge-t) + 84px)' : 'calc(var(--edge-t) + 76px)' };
  }
}

function useToastAnchor(app: App, root: { current: HTMLDivElement | null }, deps: unknown[]): void {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = (): void => {
      const spot = toastSpot(app);
      const set = (name: string, v: string | undefined): void => {
        if ((el.style.getPropertyValue(name) || undefined) === v) return;
        if (v) el.style.setProperty(name, v);
        else el.style.removeProperty(name);
      };
      // anchored by its bottom: the top is released (and the other way round)
      set('--toast-top', spot.top ?? (spot.bottom ? 'auto' : undefined));
      set('--toast-bottom', spot.bottom);
      set('--toast-left', spot.left);
      set('--toast-w', spot.w);
    };
    // frames and sheets rise into place: measure now and again once they settled; and whenever a
    // toast appears or a dialog opens or closes
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number): void => { const t = setTimeout(() => { timers.delete(t); place(); }, ms); timers.add(t); };
    const kick = (): void => { place(); later(160); later(520); };
    kick();
    const host = el.querySelector('.k-toasts');
    const overlay = el.querySelector('[data-overlay-root]');
    const mo = host || overlay ? new MutationObserver(kick) : null;
    if (host && mo) mo.observe(host, { childList: true });
    if (overlay && mo) mo.observe(overlay, { childList: true });
    window.addEventListener('resize', place);
    return () => { for (const t of timers) clearTimeout(t); mo?.disconnect(); window.removeEventListener('resize', place); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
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
  const momentUp = useMomentShowing();
  const rootRef = useRef<HTMLDivElement>(null);
  useBackKeys(app);
  useToastAnchor(app, rootRef, [stack, momentUp, ready, hasProfile]);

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
    <div class="app-root" ref={rootRef}>
      {stack.length === 0 && ready && hasProfile && <Hud />}
      {frames.map((r, i) => <Frame key={r.entry.key} r={r} top={i === topIdx} under={i === underIdx} />)}
      {/* Sheets mount here (kit `overlayRoot`): inside this root's stacking context, so the z tokens
          order them against toasts and effects. Keep it empty and unpositioned. */}
      <div data-overlay-root />
      <MomentHost />
      <Curtain />
      <GameToasts />
      <CloudShell />
      <ToastHost position="top" />
      <FxHost />
    </div>
  );
}
