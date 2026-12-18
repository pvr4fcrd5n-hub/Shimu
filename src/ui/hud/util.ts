/** Small helpers shared by the shell (HUD, moments, title, creator). */
import { useEffect, useState } from 'preact/hooks';
import type { FxPoint } from '../kit';

/** True while the media query matches (re-renders on change). */
export function useMedia(query: string): boolean {
  const get = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(query);
    const fn = (): void => setOn(m.matches);
    fn();
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return on;
}

/** Tablet / desktop layout (same breakpoint as the kit HUD). */
export const WIDE = '(min-width: 700px)';

// ── Where the last tap happened: rewards fly out from the finger that earned them ──
let lastTap: { p: FxPoint; at: number } | null = null;
let tracking = false;

export function trackTaps(): void {
  if (tracking || typeof window === 'undefined') return;
  tracking = true;
  window.addEventListener('pointerdown', e => { lastTap = { p: { x: e.clientX, y: e.clientY }, at: performance.now() }; }, { capture: true, passive: true });
}

/** The last tap point if it happened within `ms`, else null. */
export function recentTap(ms = 1500): FxPoint | null {
  return lastTap && performance.now() - lastTap.at < ms ? lastTap.p : null;
}

/** Spanish plural helper: plural(3, 'caja', 'cajas') → "3 cajas". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// ── Lumi's first welcome on the island: other shell layers (moments, the daily gift) wait for it ──
let welcomeOpen = false;
const welcomeSubs = new Set<(v: boolean) => void>();

/** Set by the welcome itself while its bubbles are on screen. */
export function setWelcomeOpen(v: boolean): void {
  if (welcomeOpen === v) return;
  welcomeOpen = v;
  for (const fn of [...welcomeSubs]) fn(v);
}

/** True while Lumi's welcome is on screen (re-renders on change). */
export function useWelcomeOpen(): boolean {
  const [v, setV] = useState(welcomeOpen);
  useEffect(() => {
    setV(welcomeOpen);
    welcomeSubs.add(setV);
    return () => { welcomeSubs.delete(setV); };
  }, []);
  return v;
}
