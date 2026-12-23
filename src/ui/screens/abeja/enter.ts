/**
 * In and out of Abecé's garden behind the cloud curtain. The garden is built the first time somebody goes in, so the
 * curtain only lifts once the world has drawn it.
 */
import type { App } from '../../app/context';
import type { ScreenProps } from '../../app/uiState';

const CLOSE_MS = 560, HOLD_MS = 300;
/** A device that takes longer than this gets to see the screen anyway. */
const GIVE_UP_MS = 7000;

type Needs = Pick<App, 'ui' | 'world' | 'audio'>;
let going = false;

export function enterBee({ ui, world, audio }: Needs, props: ScreenProps['bee'] = {}): void {
  if (going || ui.get().curtain !== null || ui.top()?.id === 'bee') return;
  going = true;
  audio.sfx('whoosh');
  ui.set({ curtain: 'Volando al jardín de Abecé…', word: null });
  setTimeout(() => {
    let done = false;
    const lift = (): void => {
      if (done) return;
      done = true; going = false;
      off(); clearTimeout(late);
      setTimeout(() => { if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
    };
    const off = world.on('beeReady', lift), late = setTimeout(lift, GIVE_UP_MS);
    ui.open('bee', props);
  }, CLOSE_MS);
}

/** Day turns to dusk (or back) with the curtain closed: `change` runs behind it. False: the clouds are busy, nothing happens. */
export function changeSky({ ui, audio }: Needs, text: string, change: () => void): boolean {
  if (going || ui.get().curtain !== null) return false;
  going = true;
  audio.sfx('whoosh', { gain: 0.6 });
  ui.set({ curtain: text });
  setTimeout(() => {
    change();
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS + 260);
  }, CLOSE_MS);
  return true;
}

/** False: the clouds are busy (coming in, or the sky is changing), and the game goes on. */
export function leaveBee({ ui, audio }: Needs, close: () => void): boolean {
  if (going || ui.get().curtain !== null) return false;
  going = true;
  audio.sfx('whoosh', { gain: 0.6 });
  ui.set({ curtain: 'Volviendo a la isla…' });
  setTimeout(() => {
    close();
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
  }, CLOSE_MS);
  return true;
}
