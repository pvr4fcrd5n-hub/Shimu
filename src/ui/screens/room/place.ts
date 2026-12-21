/**
 * Through the door: from inside the house to its garden and back, behind the cloud curtain. The
 * screen's button and a tap on the door of the 3D room both come here; the bridge then shows the
 * other place (it follows `ui.room.place`).
 */
import type { HomePlace } from '../../../core/types';
import type { UiApi } from '../../app/uiState';

const CLOSE_MS = 520;
const HOLD_MS = 420;

let going = false;

export function goPlace(ui: UiApi, to: HomePlace, sfx?: (name: 'whoosh') => void): void {
  const cur = ui.get().room;
  if (going || !cur || cur.edit || cur.place === to || ui.get().curtain !== null || ui.top()?.id !== 'room') return;
  going = true;
  sfx?.('whoosh');
  ui.set({ curtain: to === 'garden' ? 'Al jardín…' : 'A la casita…', word: null });
  setTimeout(() => {
    const now = ui.get().room;
    if (now) ui.set({ room: { ...now, place: to, edit: false, selected: null } });
    setTimeout(() => { going = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, HOLD_MS);
  }, CLOSE_MS);
}
