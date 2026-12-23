/**
 * The people of the lesson pictures: who they are, what they do and what they hold. One still pose each, chosen so that
 * the word can be read in it from far away (an arm that is clearly up, a leg that clearly kicks).
 */
import * as THREE from 'three';
import type { CritterLook, EquippedOutfit, ItemId, NpcId, PictureAct } from '../../core/types';
import { itemDef, itemModel, npcDef } from '../../data';
import { LESSON_PEOPLE, LESSON_THINGS } from '../../data/lessonThings';
import { paperKite, toyCamera } from '../critter/outfits/winter';
import { Critter, type EyeMode, type MouthMode, type NumKey } from '../critter/rig';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { wearParts } from '../world/actor';
import { words } from './places';
import { thingObject } from './things';

type Keys = Partial<Record<NumKey, number>>;
interface Act {
  keys: Keys;
  eyes?: EyeMode; mouth?: MouthMode; cross?: boolean;
  /** How it stands when the picture does not say (degrees; its best side). */
  turn?: number;
  /** In the right hand, unless the picture gives something else: a name of `LESSON_THINGS`. */
  tool?: string;
  /** How the thing in the hand tips forward (radians), and times its size. */
  tip?: number; big?: number;
  /** It has a body of its own (it never sits down for it). */
  up?: true;
}

const SIT: Keys = { sit: 1, legLs: 1.42, legRs: 1.42, legLr: 0.2, legRr: 0.2 };
const ACTS: Record<PictureAct, Act> = {
  stand: { keys: { armLr: 0.32, armRr: 0.32 } },
  wave: { keys: { armRr: 2.55, armRs: 0.1, armLr: 0.35, headZ: 0.13, roll: -0.05 }, eyes: 'happy', mouth: 'open' },
  cheer: { keys: { armLr: 2.6, armRr: 2.6, armLs: 0.1, armRs: 0.1, lift: 0.1, legLs: -0.18, legRs: -0.18, legLr: 0.25, legRr: 0.25, headX: -0.14 }, eyes: 'happy', mouth: 'open' },
  point: { keys: { armLr: 1.62, armLs: 0.25, armRr: 0.45, headY: 0.42, headZ: -0.05, roll: -0.04 }, mouth: 'open' },
  walk: { keys: { legLs: 0.62, legRs: -0.62, armLs: -0.55, armRs: 0.6, armLr: 0.3, armRr: 0.3, lean: 0.06, lift: 0.02, twist: 0.1 }, turn: 38 },
  run: { keys: { legLs: 1.05, legRs: -0.95, armLs: -0.95, armRs: 1.35, armLr: 0.5, armRr: 0.4, lean: 0.24, lift: 0.09, twist: 0.12, headX: -0.1, ears: 0.35 }, turn: 48, eyes: 'open', mouth: 'open', up: true },
  jump: { keys: { armLr: 2.3, armRr: 2.3, armLs: 0.2, armRs: 0.2, lift: 0.42, legLs: 0.75, legRs: 0.3, legLr: 0.35, legRr: 0.35, headX: -0.14, ears: -0.3 }, eyes: 'happy', mouth: 'open', up: true },
  sit: { keys: { ...SIT, armLr: 0.22, armRr: 0.22, armLs: 0.35, armRs: 0.35, lean: -0.05 } },
  sleep: { keys: { ...SIT, armLr: 0.18, armRr: 0.18, headX: 0.3, headZ: 0.14, lean: 0.08, ears: 0.35 }, eyes: 'closed' },
  think: { keys: { armRs: 1.95, armRr: -0.45, armLr: 0.3, headZ: -0.16, headX: -0.1, headY: 0.18, roll: -0.03 } },
  sad: { keys: { headX: 0.13, headZ: -0.1, lean: 0.07, armLr: 0.12, armRr: 0.12, ears: 0.55, squash: -0.03 }, eyes: 'sad', mouth: 'sad' },
  angry: { keys: { armLr: 0.95, armRr: 0.95, armLs: -0.35, armRs: -0.35, headX: 0.12, lean: 0.06, legLr: 0.15, legRr: 0.15 }, mouth: 'sad', cross: true },
  laugh: { keys: { headX: -0.24, lean: -0.08, armLs: 0.95, armRs: 0.95, armLr: -0.3, armRr: -0.3, squash: 0.03 }, eyes: 'happy', mouth: 'open' },
  surprise: { keys: { armLr: 1.2, armRr: 1.2, armLs: 0.2, armRs: 0.2, headX: -0.12, lift: 0.05, ears: -0.35 }, eyes: 'wide', mouth: 'o' },
  read: { keys: { armLs: 1.3, armRs: 1.3, armLr: -0.16, armRr: -0.16, headX: 0.16 }, eyes: 'open' },
  write: { keys: { armLs: 1.2, armLr: -0.2, armRs: 1.62, armRr: -0.4, headX: 0.12, headZ: 0.08 }, tool: 'pencil', tip: 2.55, big: 0.62 },
  paint: { keys: { armRs: 1.5, armRr: 0.25, armLs: 0.7, armLr: 0.3, headX: 0.02, headZ: -0.08 }, tool: 'paintbrush', tip: 1.0, mouth: 'open' },
  sing: { keys: { armRs: 1.5, armRr: -0.3, armLr: 1.5, armLs: 0.3, headX: -0.16, headZ: 0.08 }, tool: 'microphone', tip: 0.15, big: 0.7, eyes: 'happy', mouth: 'open' },
  dance: { keys: { roll: 0.17, twist: 0.26, lift: 0.05, armLr: 2.4, armRr: 0.75, armLs: 0.2, armRs: 0.2, legLr: 0.42, headZ: -0.14 }, eyes: 'happy', mouth: 'open' },
  guitar: { keys: { armLs: 0.95, armLr: 0.42, armRs: 0.95, armRr: -0.22, headZ: 0.1, headX: 0.06 }, eyes: 'happy', mouth: 'open' },
  drum: { keys: { armLs: 1.15, armLr: 0.1, armRs: 1.75, armRr: 0.18, headX: 0.12 }, eyes: 'happy', mouth: 'open' },
  eat: { keys: { armRs: 1.92, armRr: -0.4, armLs: 0.4, armLr: 0.3, headX: 0.08 }, tool: 'sandwich', tip: 0.2, eyes: 'happy', mouth: 'open' },
  drink: { keys: { armRs: 1.02, armRr: -0.22, armLs: 1.0, armLr: -0.24, headX: 0.1 }, tool: 'drink', tip: 0.05, big: 0.8, eyes: 'happy' },
  kick: { keys: { legRs: 1.15, legLs: -0.2, armLr: 1.1, armRr: 1.0, armLs: 0.3, armRs: -0.4, lean: -0.12, lift: 0.02, roll: 0.05 }, turn: 40, mouth: 'open', up: true },
  catch: { keys: { armLs: 1.5, armRs: 1.5, armLr: 0.2, armRr: 0.2, headX: -0.05, lean: -0.06, lift: 0.03, legLr: 0.26, legRr: 0.26 }, turn: 16, eyes: 'happy', mouth: 'open', up: true },
  swim: { keys: { armLr: 1.5, armRr: 2.2, armLs: 0.5, armRs: 0.6, headX: -0.12, headZ: 0.06 }, eyes: 'happy', mouth: 'open', up: true },
  fish: { keys: { headX: 0.06 }, turn: 34 },
  water: { keys: { armLr: 0.35, headX: 0.2, lean: 0.1 }, tool: 'watering_can', turn: 24 },
  kite: { keys: { armRr: 2.3, armRs: 0.35, armLr: 0.5, headX: -0.26, headY: -0.12 }, mouth: 'open', up: true },
  photo: { keys: { armLs: 1.75, armRs: 1.75, armLr: -0.28, armRr: -0.28, headX: 0.02 }, turn: 30 },
  phone: { keys: { armRs: 2.05, armRr: -0.12, armLr: 0.6, armLs: 0.45, headZ: -0.14 }, tool: 'phone', tip: -0.2, mouth: 'open' },
  carry: { keys: { armLs: 1.3, armRs: 1.3, armLr: 0.02, armRr: 0.02, lean: -0.08 } },
  climb: { keys: { armLs: 2.7, armRs: 2.2, armLr: 0.2, armRr: 0.2, legLs: 0.9, legRs: 0.1, headX: -0.2 }, turn: 160, mouth: 'open', up: true },
  cook: { keys: { armRs: 1.3, armRr: 0.05, armLs: 1.2, armLr: -0.1, headX: 0.12 }, tool: 'spoon', tip: 0.6, mouth: 'open' },
  raise: { keys: { armLr: 2.52, armLs: 0.22, armRr: 0.22, headX: -0.06, headZ: 0.3, roll: 0.17, lift: 0.02 }, eyes: 'open', mouth: 'open' },
  clap: { keys: { armLs: 1.62, armRs: 1.62, armLr: -0.52, armRr: -0.52, headX: -0.1, headZ: 0.06, lift: 0.03 }, eyes: 'happy', mouth: 'open' },
  listen: { keys: { armRr: 2.36, armRs: 0.42, armLr: 0.3, headZ: 0.17, headY: 0.12, roll: 0.04 }, eyes: 'open' },
  shh: { keys: { armRs: 1.9, armRr: -0.6, armLr: 0.3, headX: 0.05, lean: 0.05 }, eyes: 'wide', mouth: 'o' },
  brush: { keys: { armRs: 1.55, armRr: 0.02, armLr: 0.35, armLs: 0.2, headX: -0.04 }, eyes: 'happy', mouth: 'open' },
  wash: { keys: { armLs: 1.18, armRs: 1.18, armLr: -0.3, armRr: -0.3, headX: 0.16 }, eyes: 'happy', mouth: 'open' },
  me: { keys: { armRs: 1.12, armRr: -0.62, armLr: 0.32, headX: -0.06, headZ: 0.08, roll: -0.02 }, eyes: 'happy', mouth: 'open' },
  yawn: { keys: { armLr: 2.45, armLs: 0.05, armRr: 1.55, armRs: 0.75, headX: -0.2, headZ: 0.12, lean: -0.07, roll: 0.05, ears: 0.35 }, eyes: 'closed', mouth: 'o' },
  scared: { keys: { armLs: 1.62, armRs: 1.62, armLr: -0.34, armRr: -0.34, headX: 0.07, headY: 0.12, lean: -0.13, ears: 0.6, squash: -0.05, legLr: -0.05, legRr: -0.05 }, eyes: 'wide', mouth: 'sad' },
  hungry: { keys: { armLs: 0.92, armRs: 0.92, armLr: -0.34, armRr: -0.34, headX: -0.14, headZ: 0.1, headY: -0.12, ears: 0.2 }, eyes: 'open', mouth: 'open' },
  look: { keys: { armRs: 1.5, armRr: -0.12, armLr: 0.35, armLs: -0.2, headX: 0.04, headZ: -0.04, lean: 0.08 }, tool: 'magnifying_glass', tip: 0.05, eyes: 'wide', mouth: 'open' },
  draw: { keys: { armLs: 1.2, armLr: -0.2, armRs: 1.62, armRr: -0.4, headX: 0.04, headZ: 0.08 }, tool: 'crayon', tip: 2.55, big: 0.62, eyes: 'happy', mouth: 'open' },
  play: { keys: { ...SIT, armLs: 0.95, armRs: 1.25, armLr: 0.42, armRr: 0.3, headX: 0.08, headZ: -0.08, lean: 0.04 }, eyes: 'happy', mouth: 'open' },
};

/** What one sits on (everything else is stood on). */
export const SEATS = new Set(['chair', 'armchair', 'sofa', 'bench', 'bed', 'swing', 'log', 'stump', 'cushion', 'rocking_horse', 'hammock', 'rock', 'wheelbarrow', 'slide', 'trophy']);

export interface You { avatar: CritterLook; outfit?: EquippedOutfit }
export interface Person { root: THREE.Object3D; critter: Critter; /** What gives light in its hand. */ lamp?: THREE.Object3D; dispose(): void }
/** Hats whose brim would hide a paw held up beside the head. */
const WIDE = new Set(['hat_straw', 'hat_sombrero', 'hat_cowboy', 'hat_mora', 'hat_wizard', 'hat_explorer']);

/** An open book as its reader holds it: we see the covers, and the pages over them. */
function openBook(cover = '#6FA8E8'): Geo {
  const g = new Geo();
  for (const s of [-1, 1]) {
    g.box(0.185, 0.25, 0.022, { at: [s * 0.09, 0, 0.012], rot: [0, s * 0.3, 0], c: { y: [cover, cover] } }, 0.01);
    g.box(0.17, 0.235, 0.03, { at: [s * 0.086, 0.008, -0.014], rot: [0, s * 0.3, 0], c: '#FFF8E6' }, 0.008);
  }
  g.cyl(0.018, 0.018, 0.25, { at: [0, 0, 0.022], c: cover }, 8);
  g.star(0.045, 0.012, { at: [0.09, 0.02, 0.054], rot: [0, 0.3, 0], c: '#FFE27A' });
  return g;
}

export function person(o: { who: string; does?: PictureAct; holds?: string; wears?: ItemId; seated?: boolean; you?: You; seed?: number; /** Instead of what the act does. */ keys?: Keys }): Person | null {
  const kid = LESSON_PEOPLE[o.who], npc = kid || o.who === 'you' ? undefined : npcDef(o.who as NpcId);
  const look: CritterLook | undefined = o.who === 'you' ? o.you?.avatar : kid?.avatar ?? npc?.avatar;
  if (!look) return null;
  const outfit: EquippedOutfit = { ...(o.who === 'you' ? o.you?.outfit : kid?.outfit ?? npc?.outfit) };
  delete outfit.ride;
  const extra = o.wears && itemDef(o.wears)?.outfit?.slot;
  if (extra) outfit[extra] = o.wears;
  const act = ACTS[o.does ?? (o.seated ? 'sit' : 'stand')], trash: (() => void)[] = [];
  const c = new Critter(look, { shadows: true, bare: true, seed: o.seed ?? 0.31, scale: kid?.size ?? 1 });
  // what it holds: a piece of clothing for the hand is worn; anything else is put into the paw
  const busy = o.does === 'read' || o.does === 'guitar' || o.does === 'drum' || o.does === 'photo' || o.does === 'kite' || o.does === 'fish' || o.does === 'carry' || o.does === 'cheer' || o.does === 'swim' || o.does === 'play' || o.does === 'scared' || o.does === 'hungry' || o.does === 'yawn';
  if (busy || o.does === 'write' || act.tool) delete outfit.hand;
  const name = o.holds ?? act.tool, thing = name ? LESSON_THINGS[name] : undefined, own = thing?.item && itemDef(thing.item)?.outfit?.slot === 'hand' ? thing.item : undefined;
  if (own && o.does !== 'carry' && o.does !== 'photo' && o.does !== 'kite' && o.does !== 'read') outfit.hand = own;
  wearParts(c, outfit);

  const root = new THREE.Group(), sc = c.root.scale.x;
  root.add(c.root);
  const add = (g: Geo, at: [number, number, number], rot: [number, number, number] = [0, 0, 0], s = 1): void => {
    const geo = g.build(), m = new THREE.Mesh(geo, MAT.soft); m.castShadow = true;
    m.position.set(at[0] * sc, at[1] * sc, at[2] * sc); m.rotation.set(...rot); m.scale.setScalar(sc * s); root.add(m); trash.push(() => geo.dispose());
  };
  const give = (n: string, at: [number, number, number], rot: [number, number, number], s = 1): void => {
    const t = thingObject(n); if (!t) return;
    t.obj.position.set(at[0] * sc, at[1] * sc, at[2] * sc); t.obj.rotation.set(...rot); t.obj.scale.multiplyScalar(sc * s); root.add(t.obj); trash.push(t.dispose);
  };
  const keys: Keys = { ...act.keys, ...(o.seated && !act.up ? SIT : {}), ...o.keys };
  if (o.does === 'wave' && outfit.head && WIDE.has(itemModel(outfit.head) ?? '')) Object.assign(keys, { armRr: 1.78, armRs: 0.3 });
  let lamp: THREE.Object3D | undefined;
  // in the paw
  if (name && !own && o.does !== 'carry') {
    const t = thingObject(name);
    if (t) {
      if (thing?.hangs) { const top = new THREE.Box3().setFromObject(t.obj).max.y - 0.02; for (const x of t.obj.children) x.position.y -= top; }
      t.obj.scale.divideScalar(sc / (o.holds ? 1 : act.big ?? 1));
      c.setTool(t.obj); trash.push(t.dispose);
      const T = c.toolPose; T.w = 1; T.tip = act.tip ?? 0.25; T.lean = 0;
      T.armS = keys.armRs ?? 1.15; T.armR = keys.armRr ?? 0.1; T.armLs = keys.armLs ?? 0; T.armLr = keys.armLr ?? 0.3;
      if (!act.tool || o.does === 'stand') { T.armS = 1.2; T.armR = 0.18; }
      // it hangs from the paw, held out to the side
      if (thing?.hangs) { T.armS = 1.42; T.armR = 0.62; T.tip = 0; }
      if (thing?.lamp) lamp = t.obj;
    }
  }
  const seat = o.seated && !act.up ? -0.092 : 0;
  if (o.does === 'read') add(openBook(o.holds === 'book' ? '#6FD3D8' : '#8E9BE4'), [0, 0.4 + seat, 0.27], [-0.42, 0, 0]);
  if (o.does === 'write') { const g = new Geo(); g.box(0.24, 0.3, 0.03, { c: '#FF9E8A' }, 0.012); g.box(0.215, 0.275, 0.02, { at: [0.004, 0, 0.012], c: '#FFFDF4' }, 0.008); for (let i = 0; i < 4; i++) g.box(0.15, 0.008, 0.004, { at: [0, 0.08 - i * 0.05, 0.024], c: '#A9C4E8' }, 0.001); add(g, [0.1, 0.33 + seat, 0.25], [-0.75, 0.1, 0.1]); }
  if (o.does === 'draw') {
    // its drawing, turned to us: a house, the sun and a flower in thick wax
    const g = new Geo(); g.box(0.36, 0.29, 0.016, { c: '#FFFDF4' }, 0.012);
    const wax = (p: [number, number][], r: number, c: string): void => { g.tube(p.map(([x, y]): [number, number, number] => [x, y, 0.012]), r, { c }, p.length * 5, 6); };
    wax([[-0.12, -0.09], [-0.12, 0.0], [-0.05, 0.065], [0.02, 0.0], [0.02, -0.09], [-0.12, -0.09]], 0.0075, '#F2706B'); wax([[-0.065, -0.09], [-0.065, -0.035], [-0.035, -0.035], [-0.035, -0.09]], 0.006, '#6FA8E8');
    wax([[0.1, -0.1], [0.098, -0.05], [0.102, -0.01]], 0.006, '#4FB477'); for (let i = 0; i < 5; i++) g.ball(0.017, { at: [0.102 + Math.cos(i * 1.257 + 0.3) * 0.022, 0.012 + Math.sin(i * 1.257 + 0.3) * 0.022, 0.012], s: [1, 1, 0.35], c: '#C58CF0' }, 9); g.ball(0.013, { at: [0.102, 0.012, 0.016], s: [1, 1, 0.4], c: '#FFD84F' }, 9);
    g.ball(0.032, { at: [0.115, 0.093, 0.01], s: [1, 1, 0.25], c: '#FFC93C' }, 16); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; wax([[0.115 + Math.cos(a) * 0.04, 0.093 + Math.sin(a) * 0.04], [0.115 + Math.cos(a) * 0.053, 0.093 + Math.sin(a) * 0.053]], 0.0045, '#FFB31F'); }
    add(g, [0.1, 0.3 + seat, 0.25], [-0.2, 0.1, 0.03], 0.8);
  }
  if (o.does === 'play') {
    give('blocks', [0.0, 0, 0.6], [0, 0.35, 0], 0.8); give('teddy_bear', [0.46, 0, 0.2], [0, -0.35, 0], 0.72);
  }
  if (o.does === 'scared') {
    // it trembles, and two drops of sweat
    const g = new Geo(), k = '#8E7CF0';
    for (const s of [1, -1]) for (const [x, y, h] of [[0.36, 0.36, 0.085], [0.43, 0.4, 0.06]] as const) g.tube([[s * x, y - h, 0], [s * (x + 0.026), y - h * 0.35, 0], [s * (x - 0.008), y + h * 0.35, 0], [s * (x + 0.018), y + h, 0]], 0.0115, { c: k, glow: 0.55 }, 18, 7);
    for (const [x, y, r] of [[-0.3, 0.83, 0.028], [-0.36, 0.72, 0.02]] as const) { g.ball(r, { at: [x, y, 0.1], c: { y: ['#5FAEF0', '#A9DBFF'] }, glow: 0.3 }, 13); g.cone(r * 0.86, r * 1.95, { at: [x, y + r * 1.15, 0.1], c: '#A9DBFF', glow: 0.3 }, 13); }
    add(g, [0, seat, 0.02]);
  }
  if (o.does === 'paint') { const g = new Geo(); g.ball(1, { s: [0.15, 0.012, 0.115], c: '#E8BE88' }, 20); ['#F2706B', '#FFD84F', '#6FA8E8', '#7FD494', '#C9B4F4'].forEach((p, i) => g.ball(0.026, { at: [Math.cos(i * 0.95 + 0.4) * 0.095, 0.014, Math.sin(i * 0.95 + 0.4) * 0.07], s: [1, 0.5, 1], c: p }, 8)); add(g, [0.22, 0.27 + seat, 0.17], [0.35, 0, -0.25]); }
  if (o.does === 'guitar') give('guitar', [0.03, 0.235 + seat, 0.22], [0.02, 0, -1.02], 0.92);
  if (o.does === 'drum') {
    give('drum', [0, 0, 0.42], [0, 0, 0], 0.9);
    for (const s of [1, -1]) { const g = new Geo(); g.capsule(0.013, 0.24, { at: [0, 0.1, 0], c: '#D9A06B' }, 7); g.ball(0.026, { at: [0, 0.235, 0], c: '#FFF3DC' }, 9); add(g, s > 0 ? [0.17, 0.3, 0.19] : [-0.2, 0.45, 0.2], s > 0 ? [1.75, 0, 0.35] : [0.75, 0, -0.35]); }
  }
  // the camera at its eye, both paws on it: we see its lens
  if (o.does === 'photo') { const g = new Geo(); g.merge(toyCamera(['#6FC3F0', '#FFF6E4', '#FF8F7A'])); add(g, [0.005, 0.605 + seat, 0.4], [0.02, 0, 0], 1.55); }
  // little helps, so that each one is plain at a glance
  if (o.does === 'brush') {
    give('toothbrush', [-0.215, 0.4 + seat, 0.27], [0.24, 0, -0.76], 0.86);
    const g = new Geo(); for (const [x, y, z, r] of [[0, 0, 0, 0.026], [0.035, 0.012, -0.004, 0.02], [-0.03, 0.014, -0.004, 0.018], [0.012, -0.02, 0, 0.017]] as const) g.ball(r, { at: [x, y, z], c: { y: ['#DDEBFA', '#FFFFFF'] }, glow: 0.25 }, 9); add(g, [0.012, 0.594 + seat, 0.318]);
  }
  if (o.does === 'wash') {
    // foam between the paws, and bubbles that go up
    const g = new Geo(); for (const [x, y, z, r] of [[0, 0, 0.03, 0.05], [0.055, 0.02, 0.015, 0.038], [-0.055, 0.018, 0.018, 0.04], [0.022, 0.05, 0.012, 0.034], [-0.03, 0.05, 0.02, 0.03], [0.045, -0.026, 0.028, 0.03], [-0.04, -0.028, 0.03, 0.032]] as const) g.ball(r, { at: [x, y, z], c: { y: ['#CFE3F8', '#FFFFFF'] }, glow: 0.25 }, 11);
    for (const [x, y, r] of [[0.21, 0.16, 0.03], [-0.2, 0.2, 0.036], [0.26, 0.28, 0.02], [-0.27, 0.07, 0.022]] as const) { g.ball(r, { at: [x, y, 0.03], c: { y: ['#A9D8F4', '#F2FBFF'] }, glow: 0.3 }, 11); g.ball(r * 0.26, { at: [x - r * 0.4, y + r * 0.45, 0.03 + r * 0.72], c: '#FFFFFF', glow: 0.6 }, 6); }
    add(g, [0, 0.36 + seat, 0.27]);
  }
  if (o.does === 'clap' || o.does === 'listen') {
    // the sound: rays from the paws, or waves that arrive at the ear
    const g = new Geo(), k = '#FFB31F';
    if (o.does === 'clap') { for (const [a, l] of [[-0.62, 0.055], [0, 0.07], [0.62, 0.055]] as const) g.capsule(0.0125, l, { at: [Math.sin(a) * 0.12, 0.05 + Math.cos(a) * 0.1, 0], rot: [0, 0, -a], c: k, glow: 0.7 }, 8); add(g, [0, 0.42 + seat, 0.3]); }
    else { for (const [r, w] of [[0.07, 0.013], [0.122, 0.014], [0.176, 0.015]] as const) g.tube(Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = Math.PI + (i / 8 - 0.5) * 1.35; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), w, { c: k, glow: 0.7 }, 18, 8); add(g, [-0.36, 0.62 + seat, 0.1], [0, 0, -0.12]); }
  }
  if (o.does === 'shh') {
    // a balloon that says it
    const g = new Geo(), sh = new THREE.Shape(), w = 0.23, h = 0.125;
    sh.moveTo(-0.13, -h); sh.lineTo(-0.2, -h - 0.085); sh.lineTo(-0.045, -h); sh.absarc(w - h, 0, h, -Math.PI / 2, Math.PI / 2, false); sh.absarc(-w + h, 0, h, Math.PI / 2, Math.PI * 1.5, false); sh.closePath();
    g.add(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 18 }), { c: '#FFFFFF', glow: 0.35 });
    add(g, [0.5, 0.97 + seat, 0.1]);
    const t = words('Shh…', { w: 0.42, h: 0.22, ink: '#5B3A66' }), geo = new THREE.PlaneGeometry(0.42 * sc, 0.22 * sc), mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), m = new THREE.Mesh(geo, mat);
    m.position.set(0.5 * sc, (0.97 + seat) * sc, 0.142 * sc); root.add(m); trash.push(() => { t.dispose(); geo.dispose(); mat.dispose(); });
  }
  if (o.does === 'carry') give(name ?? 'box', [0, 0.27 + seat, 0.34], [0, 0, 0], 1);
  if (o.does === 'kick') give(name ?? 'soccer_ball', [-0.12, 0.16, 0.62], [0.4, 0.6, 0], 0.9);
  if (o.does === 'catch') {
    // between its paws, and the way it came down
    give(name ?? 'ball', [-0.02, 0.29, 0.37], [0.3, 0.4, 0], 0.88);
    const g = new Geo();
    for (const [a, b] of [[0.06, 0.2], [0.33, 0.5], [0.64, 0.8]] as const) { const at = (t: number): [number, number, number] => [-0.2 - t * 0.62, 0.5 + t * 0.75 - t * t * 0.3, 0.4 - t * 0.1]; g.tube([at(a), at((a + b) / 2), at(b)], 0.021 - a * 0.008, { c: '#FFFFFF', glow: 0.6 }, 8, 7); }
    add(g, [0, 0, 0]);
  }
  if (o.does === 'kite') {
    // it flies up to the right, with its line in the paw
    const k = new Geo(), g = new Geo(), up: [number, number, number] = [1.02, 1.62, -0.35];
    k.merge(paperKite(['#EC6A5C', '#FFE27A', '#6FD3D8'])); add(k, up, [0.1, -0.12, -0.42], 2.5);
    g.tube([[-0.3, 0.52, 0.08], [0.06, 0.82, -0.06], [0.52, 1.24, -0.22], [up[0] - 0.02, up[1] - 0.03, up[2] + 0.06]], 0.0075, { c: '#FFFDF4' }, 26, 5); add(g, [0, 0, 0]);
  }
  if (o.does === 'fish') {
    const r = new THREE.Group(), g = new Geo();
    g.cyl(0.022, 0.026, 0.2, { c: '#B98A6B' }, 8); g.cyl(0.006, 0.019, 1.05, { at: [0, 0.6, 0], c: { y: ['#F2A94A', '#FFE3A6'] } }, 8); g.cyl(0.04, 0.04, 0.03, { at: [0, 0.15, 0.045], rot: [0, 0, Math.PI / 2], c: '#FFFFFF' }, 12);
    const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = true; r.add(m); trash.push(() => m.geometry.dispose());
    c.setTool(r); Object.assign(c.toolPose, { w: 1, armS: 1.25, armR: 0.05, armLs: 1.15, armLr: -0.25, tip: 0.85, lean: -0.05 });
    const line = new Geo(); line.tube([[-0.17, 1.0, 0.98], [-0.15, 0.55, 1.12], [-0.15, 0.06, 1.14]], 0.005, { c: '#FFFFFF' }, 12, 4); line.ball(0.045, { at: [-0.15, 0.05, 1.14], c: { y: ['#FFFFFF', '#F2706B'] } }, 12); add(line, [0, 0, 0]);
  }
  if (o.does === 'water') { const g = new Geo(); for (let i = 0; i < 7; i++) g.ball(0.017, { at: [-0.2 + (i % 3) * 0.035, 0.3 - i * 0.042, 0.46 + i * 0.018], s: [0.8, 1.3, 0.8], c: '#8FD0F2' }, 7); add(g, [0, 0, 0]); }
  if (o.does === 'swim') {
    // up to the chest in the water, with rings of foam
    const g = new Geo(); g.ring(0.33, 0.016, { at: [0, 0.012, 0], c: '#FFFFFF' }, 30, 6); g.ring(0.47, 0.01, { at: [0, 0.008, 0], c: '#E6FAF7' }, 34, 5); for (const [x, z] of [[-0.36, 0.2], [0.4, 0.12], [0.3, 0.32]] as const) g.ball(0.035, { at: [x, 0.04, z], c: '#FFFFFF' }, 8); add(g, [0, 0, 0]);
    c.root.position.y = -0.3 * sc;
  }

  c.ridePose.w = 1; Object.assign(c.ridePose.keys, keys);
  c.mien = { eyes: act.eyes, mouth: act.mouth, cross: act.cross };
  for (let i = 0; i < 26; i++) c.update(1 / 30, 2.2);
  // tears for whoever is sad, and the Z's of whoever sleeps
  if (o.does === 'sad' || o.does === 'sleep') {
    root.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    if (o.does === 'sad') for (const [side, drop, s] of [[1, 0.115, 1], [-1, 0.085, 0.78], [1, 0.2, 0.62]] as const) {
      c.spot('eye', side, v); root.worldToLocal(v);
      const g = new Geo(); g.ball(0.031 * s, { c: { y: ['#5FAEF0', '#A9DBFF'] }, glow: 0.3 }, 14); g.cone(0.0265 * s, 0.06 * s, { at: [0, 0.036 * s, 0], c: '#A9DBFF', glow: 0.3 }, 14); g.ball(0.008 * s, { at: [-0.011 * s, 0.004, 0.026 * s], c: '#FFFFFF', glow: 0.6 }, 6);
      add(g, [v.x / sc + side * 0.016, v.y / sc - drop, v.z / sc + 0.02 - drop * 0.06]);
    }
    else {
      c.spot('head', 1, v); root.worldToLocal(v);
      const g = new Geo();
      for (const [x, y, s, r] of [[0.2, 0.2, 0.062, -0.12], [0.33, 0.35, 0.084, 0.1], [0.5, 0.52, 0.11, -0.06]] as const) for (const [a, b, d] of [[[-1, 1], [1, 1], 0], [[1, 1], [-1, -1], 0], [[-1, -1], [1, -1], 0]] as const) {
        const R = (p: readonly [number, number]): [number, number, number] => [x + (p[0] * Math.cos(r) - p[1] * Math.sin(r)) * s * 0.52, y + (p[0] * Math.sin(r) + p[1] * Math.cos(r)) * s * 0.62, d];
        g.tube([R(a), R([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), R(b)], 0.0145 + s * 0.06, { c: '#8E7CF0', glow: 0.55 }, 8, 7);
      }
      add(g, [v.x / sc, v.y / sc, v.z / sc + 0.12]);
    }
  }
  return { root, critter: c, lamp, dispose: () => { for (const f of trash) f(); c.dispose(); } };
}

export const actTurn = (a: PictureAct | undefined): number => (a ? ACTS[a].turn ?? 0 : 0);
