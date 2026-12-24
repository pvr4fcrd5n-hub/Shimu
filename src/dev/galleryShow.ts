/**
 * The games played at a spot, moment by moment: ?view=show&game=geodes&script=open&at=2.4 (seconds since the
 * first cue; the picture stands still there) &ui=0.42 (how much of the screen's height the game's card covers).
 * Without `at` it runs. The scripts are below.
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { ISLAND_DEFS } from '../data/islands';
import '../engine/models';
import { Island } from '../engine/world/island';
import { FX } from '../engine/kit/material';
import { Actor } from '../engine/world/actor';
import { Particles } from '../engine/world/fx';
import { GeodeShow } from '../engine/world/geodes';
import { ChimeShow } from '../engine/world/chimes';
import { BowlShow } from '../engine/world/bowling';
import { AguaShow } from '../engine/world/aguas';
import { AGUA_FLAVORS } from '../data/aguas';
import { NPC_LIST } from '../data/npcs';
import { GrapeShow } from '../engine/world/uvas';
import { RoscaShow } from '../engine/world/reyes';
import { tiltOf, type SpotShow } from '../engine/world/spotShow';
import type { AguaCue, GeodeCue, RoscaCue } from '../engine/api';

type Script = [number, unknown][];
function params0(k: string): string | null { return new URLSearchParams(location.search).get(k); }
const G = (gem: string, seed = 3, tools?: number[]): GeodeCue => ({ op: 'new', gem, seed, tools } as GeodeCue);
const hit = (by: number, k: number): GeodeCue => ({ op: 'hit', by, k });
/** The stand opens: four jars, three of the line, and a glass in quarters. */
const JARS: AguaCue = { op: 'set', jars: (['sandia', 'limon', 'mango', 'uva'] as const).map(f => ({ flavor: f, color: AGUA_FLAVORS[f].color, light: AGUA_FLAVORS[f].light })), guests: [{ npc: 'tula' }, { npc: 'tito' }, { npc: 'luna' }], glass: new URLSearchParams(location.search).get('glass') ?? 'clasico' };
const FILL: [number, AguaCue][] = [[0.1, JARS], [0.3, { op: 'come' }], [2.4, { op: 'glass', parts: 4, line: true }], [2.5, { op: 'hold', on: true }], [3.2, { op: 'open', n: 0 }], [3.9, { op: 'close' }], [4.8, { op: 'open', n: 2 }], [5.7, { op: 'close' }]];
const EXTRAS: AguaCue = { op: 'put', ice: 3, slices: 1, straw: true, umbrella: true }, SERVED: [number, AguaCue][] = [[0, { op: 'serve', ok: true }], [3.4, { op: 'pay', n: 4 }], [5.2, { op: 'leave' }]];
/** The Rosca: a bread adorned in a pattern (or `&tops=` sixteen characters, 0 = nothing), and who comes. */
const TOPS = (['cherry', 'sugar', 'green', 'pink'] as const), ADORNED = Array.from({ length: 16 }, (_, i) => TOPS[i % 4]!), WHO = ['coco', 'tula', 'castor', 'luna', 'robin', 'tito', 'mimi'].map(npc => ({ npc }));
const BREAD = (cuts: number[], of = 16): RoscaCue => ({ op: 'bread', tops: ADORNED, cuts, of }), GUESTS = (n: number): RoscaCue => ({ op: 'guests', who: WHO.slice(0, n) as never }), EIGHT = BREAD([0, 2, 4, 6, 8, 10, 12, 14]);
const SCRIPTS: Record<string, Record<string, Script>> = {
  reyes: {
    masa: [[0, { op: 'dough', tops: ADORNED.map((t, i) => (i < 9 ? t : null)) }], [0.3, { op: 'top', at: 9, top: 'orange' }], [0.55, { op: 'top', at: 10, top: 'fig' }], [0.8, { op: 'top', at: 11, top: 'nut' }], [1.05, { op: 'top', at: 12, top: 'red' }]],
    cruda: [[0, { op: 'dough', tops: ADORNED }]],
    esconde: [[0, { op: 'dough', tops: ADORNED }], [0.2, { op: 'hide', dolls: 3 }]],
    hornea: [[0, { op: 'dough', tops: ADORNED }], [0.2, { op: 'bake' }]],
    pan: [[0, BREAD([])]],
    marcas: [[-3.5, GUESTS(3)], [0, BREAD([0, 8])], [0.2, { op: 'marks', of: 16, glow: params0('glow') ? [4, 12] : [] }]],
    corta: [[-3.5, GUESTS(1)], [0, BREAD([0])], [0.2, { op: 'marks', of: 16 }], [0.6, { op: 'cut', at: 8, of: 16, ok: true }]],
    mal: [[-3.5, GUESTS(1)], [0, BREAD([0])], [0.2, { op: 'marks', of: 16 }], [0.6, { op: 'cut', at: 3, of: 16, ok: false }]],
    llegan: [[0, BREAD([0, 4, 8, 12])], [0.2, GUESTS(7)]],
    escoge: [[-3.5, GUESTS(7)], [0, EIGHT], [0.2, { op: 'choose' }]],
    reparte: [[-3.5, GUESTS(7)], [0, EIGHT], [0.2, { op: 'mine', piece: 2 }]],
    muerde: [[-8, GUESTS(7)], [-4.5, EIGHT], [-4.4, { op: 'mine', piece: 2 }], [0, { op: 'bite', seat: Number(params0('seat') ?? 2), doll: params0('doll') ? Number(params0('doll')) : null }]],
    fiesta: [[-8, GUESTS(7)], [-4.5, EIGHT], [-4.4, { op: 'mine', piece: 2 }], [0, { op: 'party' }]],
  },
  geodes: {
    new: [[0.4, G('ruby')]],
    hits: [[0.4, G('sapphire', 5)], [1.2, hit(10, 0.3)], [1.9, hit(10, 0.6)], [2.6, hit(5, 0.76)], [3.2, hit(1, 0.8)]],
    over: [[0.4, G('emerald', 7)], [1.2, hit(10, 0.7)], [2.0, { op: 'over' }]],
    open: [[0.4, G('ruby', 5)], [1.2, hit(10, 0.5)], [1.9, hit(5, 1)], [2.3, { op: 'open' }]],
    keep: [[0.4, G('opal', 2)], [0.9, hit(10, 1)], [1.3, { op: 'open' }], [4.0, { op: 'keep' }]],
  },
  chimes: {
    free: [1, 3, 5, 8, 6, 4, 2, 5].map((n, i) => [0.3 + i * 0.4, { op: 'ring', n }]),
    song: [1, 1, 5, 5, 6, 6, 5, 4, 4, 3].flatMap((n, i) => [[0.3 + i * 0.62, { op: 'next', n }], [0.76 + i * 0.62, { op: 'ring', n }]] as Script),
    no: [[0.3, { op: 'next', n: 3 }], [1.2, { op: 'no', n: 5 }]],
    party: [[0.3, { op: 'party' }]],
  },
  bowling: {
    set: [[0.2, { op: 'set' }]],
    aim: [[0.1, { op: 'set' }], [1.4, { op: 'aim' }]],
    roll: [[0.1, { op: 'set' }], [1.4, { op: 'aim' }], [1.9, { op: 'roll', to: Number(new URLSearchParams(location.search).get('to') ?? 0.1) }]],
    clear: [[0.1, { op: 'set' }], [1.4, { op: 'aim' }], [1.9, { op: 'roll', to: 0.3 }], [6.0, { op: 'clear' }], [6.6, { op: 'aim' }]],
    party: [[0.1, { op: 'set' }], [1.4, { op: 'party' }]],
  },
  aguas: {
    pour: [...FILL, [6.8, EXTRAS], ...SERVED.map(([at, c]) => [8.6 + at, c] as [number, AguaCue])],
    // the glass is poured before the clock starts: at 0 it is full, with everything in it, and it is served
    serve: [...FILL.map(([at, c]) => [at - 9, c] as [number, AguaCue]), [-2.2, EXTRAS], ...SERVED.map(([at, c]) => [0.4 + at, c] as [number, AguaCue])],
    back: [...FILL.map(([at, c]) => [at - 9, c] as [number, AguaCue]), [0.4, { op: 'serve', ok: false }], [3.4, { op: 'empty' }]],
    party: [[0.1, JARS], [1.4, { op: 'party' }]],
  },
  // (`tap`: a finger on the sky, in −1 … 1 of the picture)
  uvas: {
    mesa: [[0, { op: 'idle' }]],
    uvas: [0, 1, 2, 3, 4, 5, 6].map(m => [0.3 + m * 1.3, { op: 'grape', month: m }]),
    noche: [[-1.5, { op: 'grape', month: 11 }], [0, { op: 'midnight', year: 2027 }]],
    despierta: [[0, { op: 'idle', awake: true }]],
    deseo: [[-1.2, { op: 'sky' }], [0, { op: 'wish', shape: params0('shape') ?? 'heart' }]],
    cielo: [[-1.2, { op: 'sky' }], ...[[-0.5, 0.5], [0.4, 0.7], [-0.1, 0.2], [0.6, 0.1], [-0.6, -0.1], [0.1, 0.8]].map(([x, y], i) => [i * 0.35, { op: 'tap', x, y }] as [number, unknown])],
  },
};

export async function show(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  const game = params.get('game') ?? 'geodes', aguas = game === 'aguas', uvas = game === 'uvas', reyes = game === 'reyes', def = ISLAND_DEFS[aguas ? 'coral' : uvas || reyes ? 'shimu' : 'numeros']!, isl = new Island(def), fx = new Particles();
  stage.scene.add(isl.group, fx.group);
  stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half); stage.setSeaColors(def.colors.shallow, def.colors.deep, false, def.colors.glow);
  const show: SpotShow & { cue(c: never): void } = (game === 'chimes' ? new ChimeShow(fx) : game === 'bowling' ? new BowlShow(fx) : aguas ? new AguaShow(fx) : uvas ? new GrapeShow(fx) : reyes ? new RoscaShow(fx) : new GeodeShow(fx)) as never;
  stage.scene.add(show.group);
  const me = new Actor({ species: (params.get('sp') ?? 'gatito') as never, fur: '#FFE2C4', belly: '#FFF6EA', accent: '#F2A65A', eyes: 'sparkle' } as never, undefined, 1), coco = NPC_LIST.find(n => n.id === 'coco')!;
  const robin = NPC_LIST.find(n => n.id === 'robin')!, he = uvas ? new Actor(robin.avatar, robin.outfit, 2) : aguas || reyes ? new Actor(coco.avatar, coco.outfit, 2) : new Actor({ species: 'armadillo', fur: '#F3CFB2', belly: '#FFF3E2', accent: '#8E9BE4', eyes: 'sparkle' } as never, undefined, 2);
  stage.scene.add(me.critter.root, he.critter.root);
  const id = { geodes: 'la_bench', chimes: 'la_chimes', bowling: 'la_lane', aguas: 'co_aguas', uvas: 'uvas_table', reyes: 'reyes_table' }[game] ?? 'la_bench', prop = isl.props.find(p => p.def.id === id)!, r = prop.def.rot ?? 0;
  const spot = { def: { id, service: 'none', x: prop.x, z: prop.z, r: 2 }, x: prop.x + Math.sin(r) * 1.9, y: prop.y, z: prop.z + Math.cos(r) * 1.9, r: 2, prop, active: true };
  me.place(spot.x - 0.6, spot.z + 0.4, Math.PI, isl); he.place(spot.x + 1.2, spot.z - 0.3, Math.PI, isl);
  show.enter(spot as never, isl, me, he);
  // the party of the grapes: the rest of the family, and its own light
  const party = uvas ? show as unknown as GrapeShow : null, kin = uvas ? (params.get('kin') ?? '').split(',').filter(Boolean).map((s, i) => new Actor({ species: s, fur: ['#E9D3FF', '#FFD3DE', '#CFEAFF'][i]!, belly: '#FFFFFF', accent: '#FF9CC0', eyes: 'sparkle' } as never, undefined, 5 + i)) : [], lamp = new THREE.PointLight('#FFD6A8', 0, 9, 1.4);
  if (party) { stage.scene.add(lamp, ...kin.map(k => k.critter.root)); kin.forEach((k, i) => k.place(spot.x + (i ? 2.2 : -2.2), spot.z - 1, Math.PI, isl)); party.family(kin); for (const p of isl.props) if (p.def.id?.startsWith('uvas') && p.obj) p.obj.visible = false; }
  const script = SCRIPTS[game]?.[params.get('script') ?? 'open'] ?? [], stop = params.has('at') ? Number(params.get('at')) : Infinity, ui = Number(params.get('ui') ?? 0);
  let t = Math.min(-2.2, (script[0]?.[0] ?? 0) - 2.2), i = 0; const cam = stage.camera, camAt = new THREE.Vector3(); let dist = 0, first = true;
  const step = (dt: number): void => {
    t += dt;
    while (i < script.length && script[i]![0] <= t) {
      const c = script[i++]![1] as { op: string; x: number; y: number };
      if (c.op !== 'tap') { show.cue(c as never); continue; }
      const r = new THREE.Raycaster(); cam.updateMatrixWorld(); r.setFromCamera(new THREE.Vector2(c.x, c.y), cam); show.hands?.down(r.ray, i); show.hands?.up(i);
    }
    if (party) { stage.setHour(party.hour(Number(params.get('hour') ?? 0), dt) ?? 0); party.tint(stage); party.lamp(lamp, FX.uGlow.value * 3.4, dt); for (const k of kin) { k.update(dt, t + 5, isl); } }
    show.update(dt, t + 5); me.update(dt, t + 5, isl); if (!show.watch(he, dt)) he.critter.lookAt(null); he.update(dt, t + 5, isl); fx.update(dt);
    // the same framing as in the game (world.ts updateCamera)
    const portrait = cam.aspect < 1, fov = portrait ? 40 : 32; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const tanH = Math.tan((fov * Math.PI) / 360), wide = portrait ? 1 : 1 - ui, high = portrait ? 1 - ui : 1, v = show.view(portrait, (cam.aspect * wide) / high);
    const want = Math.max((v.across / wide) / (2 * tanH * cam.aspect), (v.tall / high) / (2 * tanH)), e = first ? 1 : 1 - Math.exp(-4 * dt); first = false;
    dist += (want - dist) * e; camAt.lerp(new THREE.Vector3(v.x, v.y, v.z), e);
    const pt = tiltOf(v, dist);
    cam.position.set(camAt.x + Math.sin(v.yaw) * Math.cos(pt) * dist, camAt.y + Math.sin(pt) * dist, camAt.z + Math.cos(v.yaw) * Math.cos(pt) * dist); cam.lookAt(camAt);
    const W = window.innerWidth, H = window.innerHeight; if (ui) cam.setViewOffset(W, H, portrait ? 0 : (W * ui) / 2, portrait ? (H * ui) / 2 : 0, W, H);
    stage.setShadowRange(v.range); stage.focusShadow(camAt); show.billboard?.(cam, t);
  };
  while (t < Math.min(stop, 0)) step(1 / 60);
  if (stop < Infinity) { while (t < stop) step(1 / 60); extras.push(() => undefined); }
  else extras.push(dt => step(Math.max(0.001, dt)));
}
