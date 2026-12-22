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
import { Actor } from '../engine/world/actor';
import { Particles } from '../engine/world/fx';
import { GeodeShow } from '../engine/world/geodes';
import { ChimeShow } from '../engine/world/chimes';
import { BowlShow } from '../engine/world/bowling';
import { AguaShow } from '../engine/world/aguas';
import { AGUA_FLAVORS } from '../data/aguas';
import { NPC_LIST } from '../data/npcs';
import type { SpotShow } from '../engine/world/spotShow';
import type { AguaCue, GeodeCue } from '../engine/api';

type Script = [number, unknown][];
const G = (gem: string, seed = 3, tools?: number[]): GeodeCue => ({ op: 'new', gem, seed, tools } as GeodeCue);
const hit = (by: number, k: number): GeodeCue => ({ op: 'hit', by, k });
/** The stand opens: four jars, three of the line, and a glass in quarters. */
const JARS: AguaCue = { op: 'set', jars: (['sandia', 'limon', 'mango', 'uva'] as const).map(f => ({ flavor: f, color: AGUA_FLAVORS[f].color, light: AGUA_FLAVORS[f].light })), guests: [{ npc: 'tula' }, { npc: 'tito' }, { npc: 'luna' }], glass: new URLSearchParams(location.search).get('glass') ?? 'clasico' };
const FILL: [number, AguaCue][] = [[0.1, JARS], [0.3, { op: 'come' }], [2.4, { op: 'glass', parts: 4, line: true }], [2.5, { op: 'hold', on: true }], [3.2, { op: 'open', n: 0 }], [3.9, { op: 'close' }], [4.8, { op: 'open', n: 2 }], [5.7, { op: 'close' }]];
const EXTRAS: AguaCue = { op: 'put', ice: 3, slices: 1, straw: true, umbrella: true }, SERVED: [number, AguaCue][] = [[0, { op: 'serve', ok: true }], [3.4, { op: 'pay', n: 4 }], [5.2, { op: 'leave' }]];
const SCRIPTS: Record<string, Record<string, Script>> = {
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
};

export async function show(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  const game = params.get('game') ?? 'geodes', aguas = game === 'aguas', def = ISLAND_DEFS[aguas ? 'coral' : 'numeros']!, isl = new Island(def), fx = new Particles();
  stage.scene.add(isl.group, fx.group);
  stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half); stage.setSeaColors(def.colors.shallow, def.colors.deep, false, def.colors.glow);
  const show: SpotShow & { cue(c: never): void } = (game === 'chimes' ? new ChimeShow(fx) : game === 'bowling' ? new BowlShow(fx) : aguas ? new AguaShow(fx) : new GeodeShow(fx)) as never;
  stage.scene.add(show.group);
  const me = new Actor({ species: (params.get('sp') ?? 'gatito') as never, fur: '#FFE2C4', belly: '#FFF6EA', accent: '#F2A65A', eyes: 'sparkle' } as never, undefined, 1), coco = NPC_LIST.find(n => n.id === 'coco')!;
  const he = aguas ? new Actor(coco.avatar, coco.outfit, 2) : new Actor({ species: 'armadillo', fur: '#F3CFB2', belly: '#FFF3E2', accent: '#8E9BE4', eyes: 'sparkle' } as never, undefined, 2);
  stage.scene.add(me.critter.root, he.critter.root);
  const id = { geodes: 'la_bench', chimes: 'la_chimes', bowling: 'la_lane', aguas: 'co_aguas' }[game] ?? 'la_bench', prop = isl.props.find(p => p.def.id === id)!, r = prop.def.rot ?? 0;
  const spot = { def: { id, service: 'none', x: prop.x, z: prop.z, r: 2 }, x: prop.x + Math.sin(r) * 1.9, y: prop.y, z: prop.z + Math.cos(r) * 1.9, r: 2, prop, active: true };
  me.place(spot.x - 0.6, spot.z + 0.4, Math.PI, isl); he.place(spot.x + 1.2, spot.z - 0.3, Math.PI, isl);
  show.enter(spot as never, isl, me, he);
  const script = SCRIPTS[game]?.[params.get('script') ?? 'open'] ?? [], stop = params.has('at') ? Number(params.get('at')) : Infinity, ui = Number(params.get('ui') ?? 0);
  let t = Math.min(-2.2, (script[0]?.[0] ?? 0) - 2.2), i = 0; const cam = stage.camera, camAt = new THREE.Vector3(); let dist = 0, first = true;
  const step = (dt: number): void => {
    t += dt;
    while (i < script.length && script[i]![0] <= t) show.cue(script[i++]![1] as never);
    show.update(dt, t + 5); me.update(dt, t + 5, isl); if (!show.watch(he, dt)) he.critter.lookAt(null); he.update(dt, t + 5, isl); fx.update(dt);
    // the same framing as in the game (world.ts updateCamera)
    const portrait = cam.aspect < 1, fov = portrait ? 40 : 32; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const v = show.view(portrait), tanH = Math.tan((fov * Math.PI) / 360), wide = portrait ? 1 : 1 - ui, high = portrait ? 1 - ui : 1;
    const want = Math.max((v.across / wide) / (2 * tanH * cam.aspect), (v.tall / high) / (2 * tanH)), e = first ? 1 : 1 - Math.exp(-4 * dt); first = false;
    dist += (want - dist) * e; camAt.lerp(new THREE.Vector3(v.x, v.y, v.z), e);
    cam.position.set(camAt.x + Math.sin(v.yaw) * Math.cos(v.pitch) * dist, camAt.y + Math.sin(v.pitch) * dist, camAt.z + Math.cos(v.yaw) * Math.cos(v.pitch) * dist); cam.lookAt(camAt);
    const W = window.innerWidth, H = window.innerHeight; if (ui) cam.setViewOffset(W, H, portrait ? 0 : (W * ui) / 2, portrait ? (H * ui) / 2 : 0, W, H);
    stage.setShadowRange(v.range); stage.focusShadow(camAt); show.billboard?.(cam, t);
  };
  while (t < Math.min(stop, 0)) step(1 / 60);
  if (stop < Infinity) { while (t < stop) step(1 / 60); extras.push(() => undefined); }
  else extras.push(dt => step(Math.max(0.001, dt)));
}
