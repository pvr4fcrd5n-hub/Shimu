/**
 * Into a chat in English from anywhere: from another friend's chat, or from a stamp of the passport. A friend of another island
 * is visited first (Capitán Brisa's clouds); on the same one the screen itself puts the player in front of them (`world.meet`).
 */
import type { App } from '../../app/context';
import type { ScreenProps } from '../../app/uiState';

/** A device that takes longer than this to show the island stays on it. */
const GIVE_UP_MS = 25000;

/** `replace`: in place of the screen on top (else over it; on another island every screen is closed). False: they can not go there. */
export function enterChat(app: Pick<App, 'ui' | 'world' | 'actions' | 'game' | 'ok'>, props: ScreenProps['chat'], replace = false): boolean {
  const { ui, world, actions, game } = app, island = game.data.npcs[props.npc]?.island;
  if (!island || island === world.island()) { if (replace) ui.replace('chat', props); else ui.open('chat', props); return true; }
  const r = actions.travel(island);
  if (!r.ok) { app.ok(r); return false; }
  ui.home();
  let off: () => void = () => undefined;
  const late = setTimeout(() => off(), GIVE_UP_MS);
  const look = (): void => {
    const s = ui.get();
    if (!s.worldReady || s.curtain !== null || world.island() !== island) return;
    off(); clearTimeout(late);
    if (!s.stack.length) ui.open('chat', props);
  };
  off = ui.subscribe(look);
  return true;
}
