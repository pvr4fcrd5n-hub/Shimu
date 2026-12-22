/**
 * In and out of the races behind the cloud curtain. The planet is built the first time somebody goes in,
 * so the clouds only lift once the world has drawn it.
 */
import type { App } from '../../app/context';
import { dealRace, keepDealt, nextPlanet } from './deal';
import type { RacePlanetId } from '../../../core/race';

const CLOSE_MS = 560, HOLD_MS = 380;
/** A device that takes longer than this gets to see the screen anyway. */
const GIVE_UP_MS = 7000;

let going = false;

export function enterRace(app: App, planet?: RacePlanetId): void {
  const { ui, world, audio } = app;
  if (going || ui.get().curtain !== null || ui.top()?.id === 'race') return;
  going = true;
  audio.sfx('whoosh');
  ui.set({ curtain: 'Inflando las llantas…', word: null });
  setTimeout(() => {
    let done = false;
    const lift = (): void => {
      if (done) return;
      done = true; going = false;
      off(); clearTimeout(late);
      setTimeout(() => { if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
    };
    const dealt = dealRace(app, planet ?? nextPlanet(app));
    if (dealt) world.setRace(dealt.show);
    keepDealt(dealt);
    const off = world.on('raceReady', lift), late = setTimeout(lift, GIVE_UP_MS);
    ui.open('race', planet ? { planet } : {});
  }, CLOSE_MS);
}

export function leaveRace({ ui, audio }: Pick<App, 'ui' | 'audio'>, close: () => void): void {
  if (going || ui.get().curtain !== null) return;
  going = true;
  audio.sfx('whoosh', { gain: 0.6 });
  ui.set({ curtain: 'Volviendo a la isla…' });
  setTimeout(() => {
    close();
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
  }, CLOSE_MS);
}
