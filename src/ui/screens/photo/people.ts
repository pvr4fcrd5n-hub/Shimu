/** Who can come to a photo, where it is taken and what is written under it. */
import { dressed } from '../../../core/dye';
import { otherProfiles, pet as petOf, type SelectorEnv } from '../../../core/selectors';
import type { IslandId, NpcId, ProfileId, SaveFile, Vec2 } from '../../../core/types';
import { islandLayout } from '../../../data/islands';
import { PLACE_REACH } from '../../../data/photo';
import type { PhotoGuest, ThumbRequest } from '../../../engine/api';
import { petLookOf } from '../pet/model';

export interface Person {
  key: string;
  name: string;
  /** Takes one of the three places beside the player (the pet and Lumi always fit). */
  stands: boolean;
  guest: PhotoGuest;
  /** Their portrait (null = Lumi, who is drawn by the page). */
  face: ThumbRequest | null;
  npc?: NpcId;
  sibling?: ProfileId;
}

/** The pet, Lumi, the family, and every friend already met. */
export function people(save: SaveFile, env: SelectorEnv, pid: ProfileId): Person[] {
  const me = save.profiles[pid]; if (!me) return [];
  const info = petOf(save, env, pid), look = info.state === 'pet' ? petLookOf(info) : null, out: Person[] = [];
  if (look) out.push({ key: 'pet', name: info.name || 'Mi mascota', stands: false, guest: { id: 'pet', pet: { ...look, asks: null } }, face: { kind: 'pet', pet: { ...look, asks: null }, size: 180 } });
  out.push({ key: 'lumi', name: 'Lumi', stands: false, guest: { id: 'lumi', lumi: true }, face: null });
  for (const c of otherProfiles(save, pid)) {
    const outfit = dressed(save, c.id);
    out.push({ key: `p:${c.id}`, name: c.name, stands: true, sibling: c.id, guest: { id: c.id, look: c.avatar, outfit }, face: { kind: 'avatar', avatar: c.avatar, outfit, pose: 'bust', size: 180 } });
  }
  for (const id of Object.keys(env.data.npcs) as NpcId[]) {
    const def = env.data.npcs[id]; if (!def || !me.friends[id]?.met) continue;
    out.push({ key: id, name: def.name, stands: true, npc: id, guest: { id, npc: id }, face: { kind: 'npc', npc: id, size: 180 } });
  }
  return out;
}

/** Places that say little about where one is: only when nothing better is near. */
const SMALL = new Set(['questboard', 'mailbox', 'games', 'hide', 'race', 'maps', 'fishing', 'uvas', 'pinata', 'rosca', 'reyes', 'aguas', 'chimes', 'geodes', 'bowling']);
const NAMELESS = new Set(['plot', 'tree', 'bench']);
/** Where people take photos: they win over a shop at the same distance. */
const SIGHTS = new Set(['none', 'lighthouse', 'telescope', 'wheel', 'library']);

/** The name of the closest place ("Muelle"), or null out in the open. */
export function placeNear(island: IslandId, at: Vec2): string | null {
  let best: string | null = null, least = PLACE_REACH;
  for (const s of islandLayout(island)?.spots ?? []) {
    if (NAMELESS.has(s.service)) continue;
    const d = Math.hypot(s.x - at.x, s.z - at.z) - (s.r ?? 1.5) + (SMALL.has(s.service) ? 3 : SIGHTS.has(s.service) ? -2 : s.service === 'home' ? 1.5 : 0);
    if (d < least) { least = d; best = s.service === 'home' ? 'Las casitas' : s.label; }
  }
  return best;
}
