/** A gem's name aloud in both languages, one after the other; anything said afterwards takes its place. */
import type { GemId } from '../../../core/geodes';
import { GEM_WORDS } from '../../../data/gems';
import type { App } from '../../app/context';

let turn = 0;
export function sayGem(app: App, id: GemId): void {
  const w = GEM_WORDS[id], me = ++turn;
  // (`onEnd` also comes when another line takes its place, or when the voice is stopped)
  let still = true;
  window.setTimeout(() => { still = me === turn; }, 0);
  app.audio.say(w.es, 'es', { onEnd: () => { if (still && me === turn) app.say(w.en, 'en'); } });
}
/** Whatever was being said is over: no second half comes. */
export function hush(app: App): void { turn++; app.audio.stopSay(); }
