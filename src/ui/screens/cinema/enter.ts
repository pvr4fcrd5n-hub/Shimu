/**
 * In and out of the Cine Luciérnaga behind the cloud curtain. Its stage is built the first time somebody
 * goes in, so the clouds only lift once the world has drawn it.
 */
import type { App } from '../../app/context';
import type { ScreenProps } from '../../app/uiState';

const CLOSE_MS = 560, HOLD_MS = 380;
/** A device that takes longer than this gets to see the screen anyway. */
const GIVE_UP_MS = 7000;

type Needs = Pick<App, 'ui' | 'world' | 'audio'>;
let going = false;

export function enterCinema({ ui, world, audio }: Needs, props: ScreenProps['cinema'] = {}): void {
  if (going || ui.get().curtain !== null || ui.top()?.id === 'cinema') return;
  going = true;
  audio.sfx('whoosh');
  ui.set({ curtain: 'Buscando un buen cojín…', word: null });
  setTimeout(() => {
    let done = false;
    const lift = (): void => {
      if (done) return;
      done = true; going = false;
      off(); clearTimeout(late);
      setTimeout(() => { if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
    };
    const off = world.on('cinemaReady', lift), late = setTimeout(lift, GIVE_UP_MS);
    ui.open('cinema', props);
  }, CLOSE_MS);
}

export function leaveCinema({ ui, audio }: Needs, close: () => void): void {
  if (going || ui.get().curtain !== null) return;
  going = true;
  audio.sfx('whoosh', { gain: 0.6 });
  ui.set({ curtain: 'Volviendo a la playa…' });
  setTimeout(() => {
    close();
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
  }, CLOSE_MS);
}
