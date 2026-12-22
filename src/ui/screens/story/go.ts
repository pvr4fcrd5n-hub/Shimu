/** "¡Vamos!": from the notebook, the ribbon or a card to where the story goes on (docs/GAME_DESIGN.md "El secreto del Faro"). */
import { campaignNow, type StoryNow } from '../../../core/selectors';
import { storyAt, thingsLeft } from '../../../core/campaign';
import type { Place } from '../../../data/campaign/types';
import type { IslandDef } from '../../../data/islandDef';
import { islandLayout } from '../../../data/islands';
import type { InteractTarget } from '../../../engine/api';
import type { Vec2 } from '../../../core/types';
import { toast } from '../../kit';
import type { App } from '../../app/context';
import { STORY_QUIET } from '../../app/uiState';

/** How far the place of a scene may be for the camera to go there. */
export const STAGE = 8;
/** The goals whose scene belongs to their island, and (but `find`) to the very place: the lamp, the pier, Bruma at the last point. */
const PLACED = new Set<StoryNow['goal']>(['meet', 'go', 'home', 'find', 'still', 'follow', 'catch']);

const CLOUDS_IN_MS = 620, CLOUDS_HOLD_MS = 520;

/** One step of the story, to tell it apart from any other. */
export const stepKey = (n: StoryNow): string => `${n.chapter}:${n.step}`;

/** Where a place is on an island, and what can be used there (null = not on this island). */
export function placeOn(layout: IslandDef, place: Place): { target: InteractTarget | null; at: Vec2; r: number } | null {
  if ('at' in place) return { target: null, at: place.at, r: 0 };
  if ('npc' in place) {
    const n = layout.npcs.find(q => q.npc === place.npc);
    return n ? { target: { kind: 'npc', id: n.npc }, at: { x: n.x, z: n.z }, r: 0 } : null;
  }
  const s = layout.spots.find(q => q.id === place.spot);
  return s ? { target: { kind: 'spot', id: s.id, service: s.service }, at: { x: s.x, z: s.z }, r: s.r ?? 0 } : null;
}

/** The point the step leads to now on this island: its place, the nearest thing still there, or where Bruma was seen. */
export function wayTo(app: Pick<App, 'game' | 'world' | 'ui'>, now: StoryNow, layout: IslandDef): Vec2 | null {
  const save = app.game.store.get();
  const p = save.activeProfile ? save.profiles[save.activeProfile] : undefined;
  const goal = p && storyAt(app.game.data, p)?.step?.goal;
  if (goal?.type === 'find' && !now.scene) {
    const me = app.world.playerPos(), left = thingsLeft(app.game.data, p!).map(i => goal.at[i]!);
    return left.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] ?? null;
  }
  if (goal?.type === 'follow') return now.scene ? goal.at[goal.at.length - 1]! : goal.at[app.ui.get().story?.hop ?? 0] ?? goal.at[0]!;
  return now.place ? placeOn(layout, now.place)?.at ?? null : null;
}

/** The waiting scene belongs to a place: the marker and the drops lead there. */
export const scenePlaced = (now: StoryNow): boolean => PLACED.has(now.goal);

/** The waiting scene can be told where the player stands: never the light of the Faro on another island. */
export function sceneFits(app: App, now: StoryNow, layout: IslandDef): boolean {
  if (!scenePlaced(now)) return true;
  if (now.island !== layout.id) return false;
  if (now.goal === 'find') return true;
  if (now.goal === 'meet') return nearFriend(app, now);
  const at = wayTo(app, now, layout), me = app.world.playerPos();
  return !at || Math.hypot(at.x - me.x, at.z - me.z) <= STAGE;
}

export function goStory(app: App): void {
  const { ui, world, audio } = app, save = app.game.store.get(), pid = save.activeProfile;
  const now = pid ? campaignNow(save, app.game.env(), pid) : null;
  const here = pid ? save.profiles[pid]!.world.island : null;
  if (!now || !here) return;
  if (now.state === 'ready') { ui.home(); ui.open('scene', { opening: true }); return; }
  if (now.state !== 'going') { if (ui.top()?.id !== 'story') ui.open('story', {}); return; }
  if (now.door && !now.scene) {
    const item = storyItem(app, pid!);
    if (now.door === 'wardrobe') { ui.home(); ui.open('wardrobe', { item }); return; }
    audio.sfx('whoosh');
    ui.set({ curtain: 'Entrando a tu casita…', word: null });
    window.setTimeout(() => {
      ui.home();
      ui.open('room', { edit: true, item });
      window.setTimeout(() => { if (ui.get().curtain !== null) ui.set({ curtain: null }); }, CLOUDS_HOLD_MS);
    }, CLOUDS_IN_MS);
    return;
  }
  const layout = islandLayout(here);
  if (now.scene && layout && sceneFits(app, now, layout)) { ui.home(); ui.open('scene', {}); return; }
  if (now.island !== here) { ui.home(); ui.open('map', { mark: now.island }); return; }
  const to = layout && wayTo(app, now, layout);
  ui.home();
  if (!to) { toast({ text: 'Todavía no llega ese lugar. ¡Pronto!', icon: 'lighthouse', tone: 'lilac', id: 'story-way' }); return; }
  ui.set({ story: { ...(ui.get().story ?? STORY_QUIET), way: stepKey(now) } });
  const target: InteractTarget | null | undefined = now.goal === 'follow' ? (now.scene ? { kind: 'story', id: 'bruma' } : null)
    : now.goal === 'find' || !now.place ? null : placeOn(layout!, now.place)?.target;
  // (the island takes steps again once the screen over it is gone)
  window.setTimeout(() => { if (!ui.get().stack.length) void world.walkTo(target ?? to, { interact: now.scene }); }, 80);
}

/** The piece a `door` step is about. */
function storyItem(app: App, pid: string): string | undefined {
  const goal = storyAt(app.game.data, app.game.store.get().profiles[pid]!)?.step?.goal;
  return goal && 'item' in goal ? goal.item : undefined;
}

function nearFriend(app: App, now: StoryNow): boolean {
  const n = app.ui.get().near?.target;
  return n?.kind === 'npc' && !!now.place && 'npc' in now.place && n.id === now.place.npc;
}
