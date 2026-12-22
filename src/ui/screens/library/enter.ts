/**
 * In and out of the Biblioteca Mágica behind the cloud curtain. Its hall is built the first time
 * somebody goes in, so the curtain only lifts once the world has drawn it.
 */
import type { App } from '../../app/context';
import type { ScreenProps } from '../../app/uiState';

const CLOSE_MS = 560, HOLD_MS = 380;
/** A device that takes longer than this gets to see the screen anyway. */
const GIVE_UP_MS = 7000;

type Needs = Pick<App, 'ui' | 'world' | 'audio'>;
let going = false;

export function enterLibrary({ ui, world, audio }: Needs, props: ScreenProps['library'] = {}): void {
  if (going || ui.get().curtain !== null || ui.top()?.id === 'library') return;
  going = true;
  audio.sfx('whoosh');
  ui.set({ curtain: 'Entrando a la Biblioteca Mágica…', word: null });
  setTimeout(() => {
    let done = false;
    const lift = (): void => {
      if (done) return;
      done = true; going = false;
      off(); clearTimeout(late);
      setTimeout(() => { if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
    };
    const off = world.on('libraryReady', lift), late = setTimeout(lift, GIVE_UP_MS);
    ui.open('library', props);
  }, CLOSE_MS);
}

export function leaveLibrary({ ui, audio }: Needs, close: () => void): void {
  if (going || ui.get().curtain !== null) return;
  going = true;
  audio.sfx('whoosh', { gain: 0.6 });
  ui.set({ curtain: ui.get().stack.length > 1 ? 'Volviendo con Tula…' : 'Volviendo a la isla…' });
  setTimeout(() => {
    close();
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
  }, CLOSE_MS);
}
