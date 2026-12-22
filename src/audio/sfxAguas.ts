/**
 * The sounds of the drinks stand (Puesto de Aguas Frescas). One door for all of them, `playAgua(what, hard)`: what the
 * world says in `aguaSound` (the same words as `AguaSound` in src/engine/api.ts) and a few of the screen's own (the bell
 * of a new customer, the till, a heart). 'open' … 'close' is one long sound: water running into a glass, that climbs as
 * the glass fills up (`hard` = how full it is: on 'open' and on each 'mark'). For the others `hard` is how strong.
 *
 * The water never stays running: it ends on 'close', on 'full', when another 'open' comes, when the page goes to the
 * back or the sound is paused, and by itself after `ALONE` ms without news. The sounds themselves are in aguas.ts.
 */
import { type AguaPlain, markPitch, type Water, waterInto } from './aguas';
import { canPlay, getGraph, onEngineChange } from './engine';
import { playSfx } from './sfx';

export type AguaSfx =
  | 'slide' | 'open' | 'close' | 'mark' | 'full' | 'ice' | 'slice' | 'straw' | 'umbrella' | 'out' | 'pour' | 'grab' | 'gulp' | 'ahh' | 'no' | 'coin' | 'step' | 'hop'
  | 'bell' | 'till' | 'heart';

const PLAIN: Record<Exclude<AguaSfx, 'open' | 'close'>, AguaPlain> = {
  slide: 'aguaSlide', mark: 'aguaMark', full: 'aguaFull', ice: 'aguaIce', slice: 'aguaSlice', straw: 'aguaStraw', umbrella: 'aguaUmbrella', out: 'aguaOut', pour: 'aguaPour', grab: 'aguaGrab',
  gulp: 'aguaGulp', ahh: 'aguaAhh', no: 'aguaNo', coin: 'aguaCoin', step: 'aguaStep', hop: 'aguaHop', bell: 'aguaBell', till: 'aguaTill', heart: 'aguaHeart',
};

const ALONE = 6000;
let water: Water | null = null, timer = 0, listening = false;
const clock = (): number => (getGraph()?.ctx.currentTime ?? 0) + 0.002;
function shut(plup: boolean): void { clearTimeout(timer); const w = water; water = null; w?.close(clock(), plup); }
const wait = (): void => { clearTimeout(timer); timer = window.setTimeout(() => shut(false), ALONE); };
/** Out of sight or paused: the clock of the sound stands still, so it is taken away, not faded. */
function gone(): void { if (!water || canPlay()) return; clearTimeout(timer); water.cut(); water = null; }

export function playAgua(what: AguaSfx, hard = 0.5): void {
  try {
    if (what === 'open') {
      shut(false);
      const g = getGraph(); if (!g || !canPlay()) return;
      if (!listening) { listening = true; onEngineChange(gone); }
      water = waterInto(g.ctx, g.sfx, clock(), hard); wait();
      return;
    }
    if (what === 'close') { shut(true); return; }
    if (what === 'full') shut(false);
    if (what === 'mark') { if (water) { water.level(hard, clock()); wait(); } playSfx('aguaMark', { pitch: markPitch(hard) }); return; }
    playSfx(PLAIN[what], { gain: 0.75 + 0.5 * Math.min(1, Math.max(0, hard)) });
  } catch { /* sound must never break the game */ }
}
